import type { Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { test, expect } from "./fixtures";

test("local startup and settings omit hosted account and billing UI", async ({
  page,
  cloudRequests,
}) => {
  // Hosted preferences left by a previous build must not reactivate services.
  await page.addInitScript(() =>
    localStorage.setItem(
      "settings",
      JSON.stringify({
        showMarkwhenUpdates: true,
        showCloudTimelines: true,
        desktopSyncFeatureEnabled: true,
        defaultVisualizationUrl: "https://timeline.markwhen.com",
      }),
    ),
  );
  await page.goto("/");
  await expect(page).toHaveTitle("Ante Meridiem");
  await expect(
    page.getByRole("heading", { name: "Ante Meridiem", exact: true }),
  ).toBeVisible();
  const manifest = await page.request.get("/manifest.webmanifest");
  expect(await manifest.json()).toMatchObject({
    name: "Ante Meridiem",
    short_name: "Ante Meridiem",
  });
  await expect(
    page.getByRole("button", { name: "New .mw", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('script[src^="https://"]')).toHaveCount(0);
  await expect(page.locator('button[aria-label="History"]')).toHaveCount(0);
  await page.getByText("File", { exact: true }).first().click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByText("Appearance", { exact: true })).toBeVisible();
  await expect(page.getByText("Account", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Apps", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Developer", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Editor", exact: true }).click();
  await expect(page.locator("#editorKeymap")).toBeVisible();
  expect(cloudRequests).toEqual([]);
});

test("the example opens with a bundled timeline and saves offline", async ({
  page,
  cloudRequests,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "View an example timeline" }).click();
  await expect(page.locator(".cm-content").first()).toContainText(
    "This example timeline showcases",
  );
  const frame = page
    .locator('iframe[src*="/_bundled-views/timeline/index.html"]:visible')
    .first();
  await expect(frame).toBeVisible();
  await expect(
    page
      .frameLocator(
        'iframe[src*="/_bundled-views/timeline/index.html"]:visible',
      )
      .first()
      .locator("#app"),
  ).not.toBeEmpty();
  await saveDraftAndReload(
    page,
    "title: Local example\n\n2026-10-17: Local example changed",
  );
  await expect(page).toHaveTitle("Local example - Ante Meridiem");
  expect(cloudRequests).toEqual([]);
});

test("saved remote views do not replace a bundled default while its catalog loads", async ({
  page,
  cloudRequests,
}) => {
  let releaseCatalog!: () => void;
  const catalogGate = new Promise<void>((resolve) => {
    releaseCatalog = resolve;
  });
  await page.route("**/_bundled-views/manifest.json", async (route) => {
    await catalogGate;
    await route.continue();
  });
  await page.addInitScript(() => {
    // Bundled iframes share this origin; seed the application once, without
    // overwriting its saved default when a visualization frame opens.
    if (window !== window.top) return;
    localStorage.setItem(
      "settings",
      JSON.stringify({
        defaultVisualizationUrl: "https://timeline.markwhen.com",
        viewUrls: ["https://timeline.markwhen.com"],
      }),
    );
  });

  try {
    await page.goto("/");
    const catalogRequest = page.waitForRequest(
      "**/_bundled-views/manifest.json",
    );
    await page
      .getByRole("button", { name: "View an example timeline" })
      .click();
    await catalogRequest;
    await expect(page.locator(".cm-content").first()).toContainText(
      "This example timeline showcases",
    );
    // The picker can show the saved URL without fetching a remote preview or
    // selecting its iframe before the bundled default becomes available.
    await expect(
      page
        .getByText("https://timeline.markwhen.com", { exact: true })
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
    await expect(page.locator('iframe[src^="https://"]')).toHaveCount(0);
    expect(cloudRequests).toEqual([]);
  } finally {
    releaseCatalog();
  }

  await expect(
    page
      .locator('iframe[src*="/_bundled-views/timeline/index.html"]:visible')
      .first(),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("settings")!).defaultVisualizationUrl,
      ),
    )
    .toContain("/_bundled-views/timeline/index.html");
  expect(cloudRequests).toEqual([]);

  // Choosing a custom view remains supported. Fulfill this intentional remote
  // selection locally so the regression never depends on a hosted service.
  const selectedRequests: string[] = [];
  await page.route("https://timeline.markwhen.com/**", async (route) => {
    selectedRequests.push(route.request().url());
    if (new URL(route.request().url()).pathname === "/mw.json") {
      return route.fulfill({ json: { name: "Custom view", iconSvgPath: "" } });
    }
    return route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><html><body>Custom view selected</body></html>",
    });
  });
  await page.getByRole("button", { name: "Views", exact: true }).click();
  await page
    .getByText("https://timeline.markwhen.com", { exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await expect(
    page
      .frameLocator('iframe[src^="https://timeline.markwhen.com"]:visible')
      .first()
      .locator("body"),
  ).toHaveText("Custom view selected");
  await expect
    .poll(() => selectedRequests)
    .toContain("https://timeline.markwhen.com/mw.json");
});

const saveDraftAndReload = async (page: Page, text: string) => {
  const editor = page.locator(".cm-content").first();
  await editor.fill(text);
  // Wait for both the durable text and the tab's reference to that save.
  await expect
    .poll(() =>
      page.evaluate((text) => {
        const saved = JSON.parse(localStorage.getItem("pages") || "{}");
        return (
          saved.pages?.some((page: { storage?: { lastUsedKey?: string } }) => {
            const key = page.storage?.lastUsedKey;
            return (
              key &&
              JSON.parse(localStorage.getItem(key) || "{}").rawString === text
            );
          }) ?? false
        );
      }, text),
    )
    .toBe(true);
  await page.reload();
  await expect(
    page.locator(".cm-content").first().locator(".cm-line"),
  ).toHaveText(text.split("\n"));
};

for (const [extension, text] of [
  ["mw", "2026-10-16: Offline markwhen draft"],
  ["md", "# Offline Markdown draft"],
]) {
  test(`edits, saves and reloads a .${extension} draft without cloud services`, async ({
    page,
    cloudRequests,
  }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: `New .${extension}`, exact: true })
      .click();
    await saveDraftAndReload(page, text);
  });
}

test("hosted imports report unavailable without requests and preserve local saves", async ({
  page,
  cloudRequests,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New .mw", exact: true }).click();
  const text =
    "import: owner/imported\n\n2026-10-16: Local document with unavailable import";
  await saveDraftAndReload(page, text);
  await expect(page.locator(".cm-importError")).toHaveCount(1);
  expect(cloudRequests).toEqual([]);
});

test("a cloud URL reports unavailable and permits local editing", async ({
  page,
  cloudRequests,
}) => {
  await page.goto("/owner/roadmap");
  await expect(page.getByRole("alert")).toHaveText(
    "Cloud documents are unavailable in this version of Ante Meridiem.",
  );
  await expect(page.locator(".cm-content")).toHaveCount(0);
  await page.getByRole("button", { name: "New local document" }).click();
  await saveDraftAndReload(
    page,
    "2026-10-16: Local recovery after a cloud URL",
  );
});

test("an explicit cloud URL takes precedence over the previously active local draft", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New .mw", exact: true }).click();
  const text = "2026-10-26: Keep the local tab when opening a URL";
  await saveDraftAndReload(page, text);
  await page.goto("/owner/requested.mw");
  await expect(
    page.getByText(
      "Cloud documents are unavailable in this version of Ante Meridiem.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.locator(".cm-content:visible")).toHaveCount(0);
  await page.getByRole("button", { name: /^\* Untitled .*\.mw$/ }).click();
  await expect(page.locator(".cm-content:visible")).toHaveText(text);
});

test("restored cloud tabs do not block a restored local draft", async ({
  page,
  cloudRequests,
}) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("pages")) return;
    const key = `__nmw__${Math.floor(Date.now() / 1000)}__local.mw`;
    localStorage.setItem(
      key,
      JSON.stringify({ rawString: "2026-10-16: Restored local draft" }),
    );
    localStorage.setItem(
      "pages",
      JSON.stringify({
        pages: [
          {
            id: 1,
            storage: {
              type: "draft",
              fileType: "markwhen",
              name: "local.mw",
              lastUsedKey: key,
            },
          },
          { id: 2, storage: { type: "collab", path: "/owner/restored" } },
        ],
        panes: {
          paneOrder: [0],
          panes: { 0: { order: [1, 2], activePageId: 1 } },
          activePaneId: 0,
        },
      }),
    );
  });
  await page.goto("/");
  await expect(page.locator(".cm-content").first()).toHaveText(
    "2026-10-16: Restored local draft",
  );
  await saveDraftAndReload(page, "2026-10-16: Updated restored local draft");
});

for (const [extension, text] of [
  ["mw", "2026-10-16: Downloaded markwhen round trip"],
  ["md", "# Downloaded Markdown round trip"],
  ["txt", "Downloaded plain text round trip"],
]) {
  test(`opens, edits, downloads and reopens a .${extension} file`, async ({
    page,
    cloudRequests,
  }, testInfo) => {
    // Exercise the download fallback used by browsers without native handles.
    await page.addInitScript(() => {
      delete (window as unknown as { showOpenFilePicker?: unknown })
        .showOpenFilePicker;
    });
    await page.goto("/");
    const chooseFile = page.waitForEvent("filechooser");
    await page
      .locator("#sidebarPanel")
      .getByRole("button", { name: "file", exact: true })
      .click();
    await (
      await chooseFile
    ).setFiles({
      name: `roundtrip.${extension}`,
      mimeType: "text/plain",
      buffer: Buffer.from("Original text"),
    });
    const editor = page.locator(".cm-content").first();
    await expect(editor).toHaveText("Original text");
    const downloading = page.waitForEvent("download");
    await editor.fill(text);
    const download = await downloading;
    const downloadedPath = testInfo.outputPath(`roundtrip.${extension}`);
    await download.saveAs(downloadedPath);
    expect(await readFile(downloadedPath, "utf8")).toBe(text);

    await page.reload();
    const reopen = page.waitForEvent("filechooser");
    await page
      .locator("#sidebarPanel")
      .getByRole("button", { name: "file", exact: true })
      .click();
    await (await reopen).setFiles(downloadedPath);
    await expect(page.locator(".cm-content").first()).toHaveText(text);
  });
}

test("saves and restores a real File System Access handle without cloud services", async ({
  page,
  cloudRequests,
}) => {
  // Use an origin-private file as the picker result: writes and structured
  // cloning are real, while no OS permission dialog or user file is involved.
  await page.addInitScript(() => {
    Object.assign(window, {
      showOpenFilePicker: async () => {
        const root = await navigator.storage.getDirectory();
        const handle = await root.getFileHandle("handle.txt", { create: true });
        const writable = await handle.createWritable();
        await writable.write("Original handle text");
        await writable.close();
        return [handle];
      },
    });
  });
  await page.goto("/");
  await page
    .locator("#sidebarPanel")
    .getByRole("button", { name: "file", exact: true })
    .click();
  const editor = page.locator(".cm-content").first();
  await expect(editor).toHaveText("Original handle text");
  await editor.fill("Updated handle text");
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const root = await navigator.storage.getDirectory();
        const handle = await root.getFileHandle("handle.txt");
        return (await handle.getFile()).text();
      }),
    )
    .toBe("Updated handle text");
  await page.reload();
  await expect(page.locator(".cm-content").first()).toHaveText(
    "Updated handle text",
  );
});

test("local export and image drops remain independent of connected contributions", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New .mw", exact: true }).click();
  const editor = page.locator(".cm-content").first();
  const text = "2026-10-25: Local editing without hosted uploads";
  await editor.fill(text);
  await editor.evaluate((element) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File(["image"], "photo.png", { type: "image/png" }),
    );
    element.dispatchEvent(
      new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }),
    );
  });
  await expect(editor).toHaveText(text);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Add to calendar...", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Export...", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Copy text to clipboard", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Get Link...", exact: true }),
  ).toHaveCount(0);
});
