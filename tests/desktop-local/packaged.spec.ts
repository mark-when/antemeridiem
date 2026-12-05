import { test, expect } from "@playwright/test";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { listPackage, extractFile } from "@electron/asar";

import { launch, resources } from "./app";

test("packaged local app omits connected services and private views", async () => {
  const files = listPackage(path.join(resources, "app.asar"), {
    isPack: false,
  });
  expect(files.some((file) => file.includes("update-electron-app"))).toBe(
    false,
  );
  expect(files.some((file) => file.includes("sync-agent"))).toBe(false);
  expect(await readdir(path.join(resources, "icons"))).toEqual([
    "icon.icns",
    "icon.ico",
  ]);
  for (const omitted of [
    "me_n_reese.jpeg",
    "banner.jpeg",
    "icon-old.icns",
    "tray.png",
  ]) {
    expect(files.some((file) => file.endsWith(`/${omitted}`))).toBe(false);
  }
  const pkg = JSON.parse(
    extractFile(path.join(resources, "app.asar"), "package.json").toString(),
  );
  expect(pkg.name).toBe("meridiem-local");
  expect(pkg.productName).toBe("Ante Meridiem");
  expect(pkg.dependencies).not.toHaveProperty("update-electron-app");
  const catalog = JSON.parse(
    extractFile(
      path.join(resources, "app.asar"),
      ".vite/build/main_window/_bundled-views/manifest.json",
    ).toString(),
  );
  expect(catalog.views.map((view: { path: string }) => view.path)).toEqual([
    "_bundled-views/timeline/index.html",
    "_bundled-views/resume/index.html",
    "_bundled-views/calendar/index.html",
  ]);
  for (const privateView of ["timeline2", "map", "oneview"]) {
    expect(
      files.some((file) => file.includes(`/_bundled-views/${privateView}/`)),
    ).toBe(false);
  }
  await expect(
    readFile(path.join(resources, "sync-agent/package.json")),
  ).rejects.toThrow();
});

test("packaged local app restores edits after restart and round-trips a disk file offline", async ({}, testInfo) => {
  const profile = await mkdtemp(
    path.join(os.tmpdir(), "meridiem-local-smoke-"),
  );
  let app: Awaited<ReturnType<typeof launch>> | undefined;
  const text = "2026-10-27: Packaged local persistence 🌳";
  try {
    app = await launch(profile);
    let page = app.page;
    await expect(
      page.getByRole("button", { name: "New .mw", exact: true }),
    ).toBeVisible();
    const api = await page.evaluate(() =>
      Object.keys(window.electronAPI ?? {}),
    );
    expect(api).toContain("setApplicationMenu");
    expect(await page.evaluate(() => window.envVars?.isElectron)).toBe(true);
    expect(
      await page.evaluate(() => window.electronAPI?.getIsFullScreen?.()),
    ).toBe(false);
    expect(api.filter((key) => /sync|update/i.test(key))).toEqual([]);
    await page.getByRole("button", { name: "New .mw", exact: true }).click();
    await page.locator(".cm-content:visible").first().fill(text);
    await expect
      .poll(() =>
        page.evaluate((text) => {
          const { pages = [] } = JSON.parse(
            localStorage.getItem("pages") || "{}",
          );
          return pages.some(
            ({ storage }: { storage?: { lastUsedKey?: string } }) =>
              storage?.lastUsedKey &&
              JSON.parse(localStorage.getItem(storage.lastUsedKey) || "{}")
                .rawString === text,
          );
        }, text),
      )
      .toBe(true);
    await page
      .getByRole("button", { name: "Timeline view", exact: true })
      .click();
    await expect(
      page
        .locator('iframe[src*="/_bundled-views/timeline/index.html"]:visible')
        .first(),
    ).toBeVisible();
    await expect(
      page
        .frameLocator(
          'iframe[src*="/_bundled-views/timeline/index.html"]:visible',
        )
        .first()
        .locator("#app"),
    ).not.toBeEmpty();
    expect(app.errors).toEqual([]);
    expect(app.requests).toEqual([]);
    await page.getByRole("button", { name: "Editor", exact: true }).click();
    await app.close();
    app = await launch(profile);
    page = app.page;
    await expect(page.locator(".cm-content:visible").first()).toHaveText(text);
    // Exercise the HTML file-picker/download path with real fixture files.
    // Native OS picker interaction remains a separate manual check.
    await page.addInitScript(() => {
      delete (window as unknown as { showOpenFilePicker?: unknown })
        .showOpenFilePicker;
    });
    await page.reload();
    const choose = page.waitForEvent("filechooser");
    await page
      .locator("#sidebarPanel")
      .getByRole("button", { name: "file", exact: true })
      .click();
    await (
      await choose
    ).setFiles({
      name: "desktop-smoke.mw",
      mimeType: "text/plain",
      buffer: Buffer.from("Original disk text"),
    });
    await expect(page.locator(".cm-content:visible").first()).toHaveText(
      "Original disk text",
    );
    const downloading = page.waitForEvent("download");
    await page.locator(".cm-content:visible").first().fill(text);
    const download = await downloading;
    const saved = testInfo.outputPath("desktop-smoke.mw");
    await download.saveAs(saved);
    expect(await readFile(saved, "utf8")).toBe(text);
    expect(app.errors).toEqual([]);
    expect(app.requests).toEqual([]);
  } finally {
    await app?.close();
    await rm(profile, { recursive: true, force: true });
  }
});
