import sharp from "sharp";
import { test, expect, visibleEditors, createDraft } from "./fixtures";

test.use({ colorScheme: "light", viewport: { width: 1440, height: 1000 } });

test("System remembers independent card and dropdown choices across reloads", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Open settings", exact: true })
    .click();
  const light = page.locator("#light-theme-select");
  const dark = page.locator("#dark-theme-select");
  await page
    .getByRole("button", { name: "Paper", exact: true })
    .first()
    .click();
  await expect(dark).toHaveValue("default");
  await dark.selectOption("nord");
  await expect(light).toHaveValue("paper");
  await expect(page.locator("html")).toHaveAttribute(
    "data-mw-theme",
    "paper:light",
  );
  await page.reload();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute(
    "data-mw-theme",
    "nord:dark",
  );
  await page
    .getByRole("button", { name: "Open settings", exact: true })
    .click();
  await light.selectOption("nord");
  await page.getByRole("button", { name: "Paper", exact: true }).last().click();
  await expect(light).toHaveValue("nord");
  await expect(dark).toHaveValue("paper");
});

test("live theme changes update the bundled timeline, swatches and gutter without editing text", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "View an example timeline" }).click();
  const frame = page.frameLocator(
    'iframe[src*="/_bundled-views/timeline/"]:visible',
  );
  const editor = visibleEditors(page);
  const text =
    "---\n#fixed: #ff00aa\n---\n2026-01-01: Launch #project\n2026-01-02: Review #fixed";
  await editor.fill(text);
  await expect(frame.locator(".eventRow")).toHaveCount(2);
  const tags = editor.locator(".cm-colorPicker");
  await expect(tags.nth(-2)).toHaveValue("#16a34c");
  await expect(tags.last()).toHaveValue("#ff00aa");
  await page
    .getByRole("button", { name: "Open settings", exact: true })
    .click();
  await page.locator("#light-theme-select").selectOption("paper");
  await expect(frame.locator("html")).toHaveAttribute(
    "data-mw-theme",
    "paper:light",
  );
  await expect(tags.nth(-2)).toHaveValue("#9a4a2e");
  await expect(tags.last()).toHaveValue("#ff00aa");
  await expect(
    page.locator('.cm-gutter-marker-color-bar[style*="154, 74, 46"]'),
  ).not.toHaveCount(0);
  await page.locator("#dark-theme-select").selectOption("nord");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(frame.locator("html")).toHaveAttribute(
    "data-mw-theme",
    "nord:dark",
  );
  await expect(tags.nth(-2)).toHaveValue("#88c0d0");
  await expect(tags.last()).toHaveValue("#ff00aa");
  await expect(frame.locator(".eventRow")).toHaveCount(2);
  await expect(editor).toHaveText(text.replaceAll("\n", ""));
});

test("ordinary root snippets win over light and dark host tokens only", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "View an example timeline" }).click();
  const frame = page.frameLocator(
    'iframe[src*="/_bundled-views/timeline/"]:visible',
  );
  await expect(frame.locator(".eventRow").first()).toBeVisible();
  await page
    .getByRole("button", { name: "Open settings", exact: true })
    .click();
  await page.locator("#dark-theme-select").selectOption("nord");
  await page.getByRole("button", { name: "Add CSS snippet" }).click();
  await page.locator("#css-snippet-name").fill("My accent");
  await page
    .locator("#css-snippet-body")
    .fill(":root { --mw-accent: #ff0099; }");
  await page.getByRole("button", { name: "Save snippet" }).click();
  const root = page.locator("html");
  await expect(root).toHaveCSS("--mw-accent", "#ff0099");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveAttribute("data-mw-theme", "nord:dark");
  await expect(root).toHaveCSS("--mw-accent", "#ff0099");
  await expect(root).toHaveCSS("--mw-editor-bg", "#2e3440");
  await expect(frame.locator("html")).toHaveCSS("--mw-accent", "#88c0d0");
  await page.getByRole("button", { name: "Disable all snippets" }).click();
  await expect(root).toHaveCSS("--mw-accent", "#88c0d0");
});

test("Default keeps the original visible gaps between tab backgrounds", async ({
  page,
}) => {
  await page.goto("/");
  for (let i = 0; i < 3; i++) await createDraft(page);
  await page.mouse.move(0, 400);
  const tabs = page.locator("[data-mw-tab]");
  await expect(tabs.last()).toHaveAttribute("data-mw-active", "true");

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute(
      "data-mw-theme",
      `default:${colorScheme}`,
    );
    const [first, second, active] = await tabs.evaluateAll((buttons) =>
      buttons.map((button) => button.getBoundingClientRect().toJSON()),
    );
    expect(second.left - first.right).toBe(3);
    expect(active.left - second.right).toBe(3);

    // A button's clickable area extends beyond its fill. Sample the middle
    // of each gap, away from the label, rounded corners and folder scoops.
    const visibleGap = async (rightEdge: number) => {
      const strip = await page.screenshot({
        animations: "disabled",
        scale: "css",
        clip: {
          x: rightEdge - 6,
          y: Math.floor(first.top + first.height / 2),
          width: 15,
          height: 1,
        },
      });
      const pixels = await sharp(strip).greyscale().raw().toBuffer();
      const background = pixels[7];
      return pixels.filter((pixel) => pixel === background).length;
    };
    expect(await visibleGap(first.right)).toBe(11);
    expect(await visibleGap(second.right)).toBe(7);
  }
});

test("layout tokens update the editor, controls and both tab row offsets live", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New .mw", exact: true }).click();
  const tab = page.locator("[data-mw-tab]").first();
  const row = tab.locator("..");
  const toolbar = page.locator('[data-mw-region="toolbar"]');
  const toggle = page.locator(".sidebarButtonSlot").first();
  const editor = page.locator(".mainCodeMirror:visible");
  await expect(tab).toHaveCSS("width", "208px");
  await expect(row).toHaveCSS("padding-left", "24px");
  await expect(toolbar).toHaveCSS("height", "28px");
  await expect(toggle).toHaveCSS("height", "40px");
  const settings = page.getByRole("button", {
    name: "Open settings",
    exact: true,
  });
  await settings.click();
  const theme = {
    schemaVersion: 1,
    id: "compact",
    name: "Compact",
    variants: {
      light: {
        isDark: false,
        tokens: {
          "bg-primary": "#fff",
          "bg-secondary": "#eee",
          "bg-elevated": "#fff",
          "border-default": "#ccc",
          "text-primary": "#222",
          "text-muted": "#444",
          accent: "#467445",
          "tab-width": "10rem",
          "tab-radius": "3px",
          "tab-padding-y": "1px",
          "tab-gap": "6px",
          "tab-row-height": "34px",
          "tab-row-padding-top": "2px",
          "tab-row-padding-left": "8px",
          "tab-row-padding-left-collapsed": "4px",
          "toolbar-height": "26px",
          "toolbar-padding-x": "6px",
          "chrome-edge-padding": "4px",
          "chrome-panel-padding": "6px",
          "sidebar-row-padding-y": "1px",
          "sidebar-row-padding-x": "5px",
          "menu-item-padding-x": "6px",
          "menu-item-padding-y": "0",
          "dialog-padding": "6px",
          "button-padding-x": "6px",
          "button-padding-y": "2px",
          "editor-max-width": "320px",
          "editor-padding-x": "8px",
          "editor-gutter-gap": "4px",
        },
      },
    },
  };
  await page
    .locator('input[type=file][accept*="json"]')
    .last()
    .setInputFiles({
      name: "compact.theme.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(theme)),
    });
  await expect(page.locator("html")).toHaveAttribute(
    "data-mw-theme",
    "compact:light",
  );
  const appearance = page.getByRole("button", {
    name: "Appearance",
    exact: true,
  });
  await expect(appearance).toHaveCSS("padding-left", "6px");
  await expect(appearance).toHaveCSS("padding-top", "2px");
  await expect(appearance).toHaveCSS("margin-left", "6px");
  await expect(tab).toHaveCSS("width", "160px");
  await expect(tab).toHaveCSS("border-top-left-radius", "3px");
  await expect(tab.locator(":scope > div").first()).toHaveCSS(
    "padding-top",
    "1px",
  );
  await expect(row).toHaveCSS("column-gap", "6px");
  await expect(row).toHaveCSS("padding-left", "8px");
  await expect(row).toHaveCSS("padding-top", "2px");
  await expect(toolbar).toHaveCSS("height", "26px");
  await expect(
    toolbar.getByRole("button", { name: "File", exact: true }),
  ).toHaveCSS("padding-left", "6px");
  await expect(toggle).toHaveCSS("height", "34px");
  await expect(toggle).toHaveCSS("left", "4px");
  await expect(page.locator(".sidebarButtonSlot").last()).toHaveCSS(
    "right",
    "6px",
  );
  await expect(page.locator(".sidebarButtonsOverlay")).toHaveCSS("top", "26px");
  await expect(editor.locator(".cm-scroller").first()).toHaveCSS(
    "margin-left",
    "8px",
  );
  await expect(editor.locator(".cm-gutters")).toHaveCSS("margin-right", "4px");
  await expect
    .poll(() =>
      editor
        .locator(".cm-content")
        .evaluate((el) => parseFloat(getComputedStyle(el).marginLeft)),
    )
    .toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  const treeItem = page.locator("#sidebarPanel").getByRole("treeitem").first();
  await expect(treeItem).toHaveCSS("padding-top", "1px");
  await expect(treeItem.locator("..")).toHaveCSS("padding-left", "5px");
  await toolbar.getByRole("button", { name: "File", exact: true }).click();
  const item = toolbar.locator("dialog[open] button").first();
  await expect(item).toHaveCSS("padding-left", "6px");
  await expect(item).toHaveCSS("padding-top", "0px");
  await page.keyboard.press("Escape");
  await toggle.locator("button").click();
  await expect(row).toHaveCSS("padding-left", "4px");
  await expect(page.locator("#sidebarPanel")).toBeHidden();
  expect((await tab.boundingBox())!.x).toBeGreaterThanOrEqual(
    (await toggle.boundingBox())!.x + (await toggle.boundingBox())!.width,
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(tab).toHaveCSS("width", "208px");
  await expect(row).toHaveCSS("padding-left", "12px");
  await expect(toolbar).toHaveCSS("height", "28px");
  await expect(toggle).toHaveCSS("height", "40px");
});

test("tab dragging includes themed gaps and keeps the sidebar toggle clear", async ({
  page,
}) => {
  await page.goto("/");
  const first = await createDraft(page);
  const second = await createDraft(page);
  await page.addStyleTag({
    content: `
    :root {
      --mw-tab-gap: 9px;
      --mw-tab-width: 9rem;
      --mw-tab-padding-y: 80px;
      --mw-tab-row-height: 1px;
      --mw-tab-row-padding-top: 8px;
      --mw-chrome-edge-padding: 24px;
      --mw-tab-row-padding-left-collapsed: 0px;
    }
  `,
  });
  const tabs = page.locator("[data-mw-tab]");
  const toggle = page.locator(".sidebarButtonSlot").first();
  await toggle.locator("button").click();
  await expect(page.locator("#sidebarPanel")).toBeHidden();
  const strip = page.locator('[data-mw-region="tabs"]');
  await expect(strip).toHaveCSS("height", "32px");
  const slot = (await toggle.boundingBox())!;
  const start = (await tabs.first().boundingBox())!;
  const end = (await tabs.last().boundingBox())!;
  expect(start.x).toBeGreaterThanOrEqual(slot.x + slot.width);
  expect(start.y + start.height).toBeLessThanOrEqual(slot.y + slot.height);
  const y = start.y + start.height / 2;
  await page.mouse.move(start.x + 40, y);
  await page.mouse.down();
  await page.mouse.move(end.x + 40, y, { steps: 8 });
  await expect
    .poll(async () => (await tabs.last().boundingBox())!.x)
    .toBeCloseTo(start.x, 0);
  await page.mouse.up();
  await expect(tabs.first()).toContainText(second);
  await expect(tabs.last()).toContainText(first);
});
