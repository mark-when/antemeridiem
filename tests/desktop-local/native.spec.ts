import { test, expect, type Page } from "@playwright/test";
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rename,
  rm,
} from "node:fs/promises";
import path from "node:path";
import { launch } from "./app";

// OS panels are deliberately selected by an operator. No picker shim, HTML
// input, OPFS substitute, or privileged test-only bridge is installed.
test("native pickers save a real file and restore its handle after restart", async () => {
  test.skip(
    process.platform !== "darwin" ||
      process.env.MERIDIEM_NATIVE_PICKERS !== "1",
    "Requires a macOS operator to select native OS file/folder panels",
  );
  test.setTimeout(600_000);
  const root = await mkdtemp("/tmp/meridiem-native-checkpoint-");
  const folder = path.join(root, "Workspace with spaces");
  await mkdir(folder);
  const file = path.join(folder, "native-note.mw");
  const renamed = path.join(folder, "renamed-note.mw");
  const initial = "2026-10-27: Native disk file 🌳";
  const edited = "2026-10-27: Native save before restart 🌳";
  await writeFile(file, initial);
  let app: Awaited<ReturnType<typeof launch>> | undefined;
  const openFile = async (page: Page, target: string, expected: string) => {
    expect(
      await page.evaluate(
        () =>
          typeof (window as unknown as { showOpenFilePicker?: unknown })
            .showOpenFilePicker,
      ),
    ).toBe("function");
    console.log(`NATIVE FILE PICKER: select ${target}`);
    await page
      .locator("#sidebarPanel")
      .getByRole("button", { name: "file", exact: true })
      .click();
    await expect(page.locator(".cm-content:visible").first()).toHaveText(
      expected,
      { timeout: 300_000 },
    );
  };
  try {
    app = await launch(path.join(root, "profile"));
    let page = app.page;
    await openFile(page, file, initial);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("pages") || "{}").pages?.some(
              (page: { storage?: { type?: string } }) =>
                page.storage?.type === "fileHandle",
            ) ?? false,
        ),
      )
      .toBe(true);
    await page.locator(".cm-content:visible").first().fill(edited);
    await expect.poll(() => readFile(file, "utf8")).toBe(edited);
    console.log(`NATIVE FOLDER PICKER: select ${folder}`);
    await page
      .locator("#sidebarPanel")
      .getByRole("button", { name: "folder", exact: true })
      .click();
    await expect(
      page
        .locator("#sidebarPanel")
        .getByText("Workspace with spaces", { exact: true }),
    ).toBeVisible({ timeout: 300_000 });
    await expect(
      page
        .locator('span[title="Workspace with spaces"]')
        .locator("../..")
        .getByRole("treeitem", { name: "native-note.mw", exact: true }),
    ).toBeVisible();
    await app.close();
    app = await launch(path.join(root, "profile"));
    page = app.page;
    await expect(page.locator(".cm-content:visible").first()).toHaveText(
      edited,
    );
    const afterRestart = "2026-10-27: Native save after restart 🌳";
    await page.locator(".cm-content:visible").first().fill(afterRestart);
    await expect.poll(() => readFile(file, "utf8")).toBe(afterRestart);
    const external = "2026-10-27: Changed outside the app";
    await writeFile(file, external);
    await page.reload();
    await expect(page.locator(".cm-content:visible").first()).toHaveText(
      external,
    );
    await rename(file, renamed);
    await page.reload();
    // Open the renamed file through the real restored directory handle.
    // Subsequent writes must target the new path only.
    await page
      .locator('span[title="Workspace with spaces"]')
      .locator("../..")
      .getByRole("treeitem", { name: "renamed-note.mw", exact: true })
      .click();
    await expect(page.locator(".cm-content:visible").first()).toHaveText(
      external,
    );
    const afterRename = "2026-10-27: Save after external rename";
    await page.locator(".cm-content:visible").first().fill(afterRename);
    await expect.poll(() => readFile(renamed, "utf8")).toBe(afterRename);
    await expect(readFile(file)).rejects.toThrow();
    await app.close();
    app = await launch(path.join(root, "profile"));
    page = app.page;
    await expect(
      page.locator('span[title="Workspace with spaces"]'),
    ).toBeVisible();
    await expect(page.locator(".cm-content:visible").first()).toHaveText(
      afterRename,
    );
    await rm(renamed);
    await page
      .locator('span[title="Workspace with spaces"]')
      .locator("../..")
      .getByRole("button", { name: "Refresh", exact: true })
      .click();
    await expect(
      page
        .locator('span[title="Workspace with spaces"]')
        .locator("../..")
        .getByRole("treeitem"),
    ).toHaveCount(0);
    await expect(page.locator(".cm-content:visible").first()).toHaveText(
      afterRename,
    );
    await page.reload();
    await expect(page.locator(".cm-content:visible")).toHaveCount(0);
    await page
      .getByRole("button", { name: "New tab", exact: true })
      .first()
      .click();
    await page.getByRole("button", { name: "New .mw", exact: true }).click();
    await page
      .locator(".cm-content:visible")
      .first()
      .fill("2026-10-27: Local recovery after external deletion");
    await expect
      .poll(() =>
        page.evaluate(() => {
          const { pages = [] } = JSON.parse(
            localStorage.getItem("pages") || "{}",
          );
          return pages.some(
            ({ storage }: { storage?: { lastUsedKey?: string } }) =>
              storage?.lastUsedKey &&
              JSON.parse(localStorage.getItem(storage.lastUsedKey) || "{}")
                .rawString ===
                "2026-10-27: Local recovery after external deletion",
          );
        }),
      )
      .toBe(true);
    await expect(readFile(renamed)).rejects.toThrow();
    expect(app.errors).toEqual([]);
    expect(app.requests).toEqual([]);
    console.log(
      "NATIVE CHECKPOINT PASSED: disk writes, restart, external edit/rename/deletion, and native folder restoration",
    );
  } finally {
    await app?.close();
    await rm(root, { recursive: true, force: true });
  }
});
