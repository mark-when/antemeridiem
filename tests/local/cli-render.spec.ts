import { test, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const packageRoot = fileURLToPath(new URL("../..", import.meta.url));
const cliBundle = path.join(packageRoot, "dist-cli", "cli.mjs");

const SAMPLE_MARKWHEN = `---
title: CLI Render Smoke Test
---

2026-01-10: Kickoff milestone 🚀 #milestone
2026-02-01/2026-02-15: Build CLI features #work
2026-03-01: Ship release #release
`;

test.describe("mw CLI self-contained HTML rendering", () => {
  for (const view of ["timeline", "calendar", "resume"] as const) {
    test(`renders ${view} view offline with zero page or console errors`, async ({
      page,
    }) => {
      const dir = await mkdtemp(path.join(os.tmpdir(), `mw-render-${view}-`));
      const inputPath = path.join(dir, "sample.mw");
      const outputPath = path.join(dir, `${view}.html`);
      try {
        await writeFile(inputPath, SAMPLE_MARKWHEN, "utf8");
        await execFileAsync(process.execPath, [
          cliBundle,
          "render",
          inputPath,
          "--view",
          view,
          "--theme",
          "dark",
          "-o",
          outputPath,
        ]);

        const pageErrors: string[] = [];
        const consoleErrors: string[] = [];
        const externalRequests: string[] = [];

        page.on("pageerror", (err) => pageErrors.push(err.message));
        page.on("console", (msg) => {
          if (msg.type() === "error") {
            consoleErrors.push(msg.text());
          }
        });
        await page.route("**/*", (route) => {
          const url = route.request().url();
          if (url.startsWith("file://") || url.startsWith("data:")) {
            return route.continue();
          }
          externalRequests.push(url);
          return route.abort();
        });

        await page.goto(pathToFileURL(outputPath).toString(), {
          waitUntil: "networkidle",
        });

        if (view === "calendar") {
          await expect(page.locator("#root")).not.toBeEmpty();
        } else {
          await expect(page.locator("#app")).not.toBeEmpty();
        }

        // Verify View Protocol v2 dark theme & document bootstrap state
        const v2Bootstrap = await page.evaluate(() => {
          const w = window as unknown as {
            __markwhen_initial_theme?: {
              isDark?: boolean;
              tokens?: Record<string, string>;
            };
            __markwhen_initial_document?: {
              key?: string;
              rawText?: string;
              parsed?: unknown;
            };
          };
          return {
            isDark: w.__markwhen_initial_theme?.isDark === true,
            hasTokens: Boolean(
              w.__markwhen_initial_theme?.tokens?.["bg-primary"],
            ),
            hasDocument: Boolean(w.__markwhen_initial_document?.parsed),
            dataTheme: document.documentElement.dataset.theme,
            hasThemeStyle: Boolean(
              document.querySelector("style[data-mw-theme]"),
            ),
          };
        });
        expect(v2Bootstrap).toEqual({
          isDark: true,
          hasTokens: true,
          hasDocument: true,
          dataTheme: "dark",
          hasThemeStyle: true,
        });

        // Verify rendered content reflects our sample events
        if (view === "timeline" || view === "resume") {
          await expect(page.locator("body")).toContainText(
            "Build CLI features",
          );
        }

        expect(pageErrors).toEqual([]);
        expect(consoleErrors).toEqual([]);
        expect(externalRequests).toEqual([]);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });
  }
});
