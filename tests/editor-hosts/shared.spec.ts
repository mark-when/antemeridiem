import { test, expect } from "./fixtures";

test("typing, undo and redo preserve the loaded document", async ({ host }) => {
  const initial = "2026-10-27: Shared editor";
  await host.load(initial);
  await host.editor.press("ControlOrMeta+End");
  await host.editor.pressSequentially(" updated");
  await expect(host.editor).toHaveText(`${initial} updated`);
  await host.undo();
  await expect(host.editor).toHaveText(initial);
  await host.redo();
  await expect(host.editor).toHaveText(`${initial} updated`);
});

test("replacing Unicode text preserves combining characters and emoji", async ({
  host,
}) => {
  await host.load("Notes 😀 café");
  const replacement = "Résumé 👩🏽‍💻\n2026-10-27: ✓";
  await host.editor.fill(replacement);
  await expect.poll(() => host.editor.innerText()).toBe(replacement);
});

test("touch-selectable date completion uses the same fixed clock", async ({
  host,
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-10-27T16:00:00Z"));
  await host.load("");
  await host.editor.pressSequentially("tomorrow");
  await page
    .getByRole("option")
    .filter({ hasText: "2026-10-28" })
    .first()
    .click();
  await expect(host.editor).toHaveText("2026-10-28: ");
});

test("Markwhen syntax is removed when opening a Markdown document", async ({
  host,
}) => {
  const source = "2026-10-27: Milestone";
  await host.load(source);
  await expect(host.editor.locator(".cm-daterange")).toHaveText("2026-10-27");
  await host.load(source, "markdown");
  await expect(host.editor.locator(".cm-daterange")).toHaveCount(0);
  await expect(host.editor).toHaveText(source);
});
