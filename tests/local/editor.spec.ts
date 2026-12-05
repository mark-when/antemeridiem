import {
  createDraft,
  expect,
  savedDraftTexts,
  switchDocument,
  test,
  visibleEditors,
} from "./fixtures";

test("switching documents isolates edits and undo, and restores both documents after reload", async ({
  page,
}) => {
  await page.goto("/");
  const editor = visibleEditors(page);
  const firstName = await createDraft(page);
  const firstText = "2026-10-18: Document A";
  await editor.fill(firstText);

  const secondName = await createDraft(page);
  expect(secondName).not.toBe(firstName);
  const secondText = "2026-10-19: Document B";
  await editor.fill(secondText);

  await switchDocument(page, firstName);
  await expect(editor).toHaveText(firstText);
  await editor.press("End");
  await editor.pressSequentially(" updated");
  await expect(editor).toHaveText(`${firstText} updated`);

  await switchDocument(page, secondName);
  await expect(editor).toHaveText(secondText);
  await editor.press("End");
  await editor.pressSequentially(" independently");
  await expect(editor).toHaveText(`${secondText} independently`);

  await switchDocument(page, firstName);
  await expect(editor).toHaveText(`${firstText} updated`);
  await editor.press("ControlOrMeta+z");
  await expect(editor).toHaveText(firstText);
  await editor.press(
    process.platform === "darwin" ? "Meta+Shift+z" : "Control+y",
  );
  await expect(editor).toHaveText(`${firstText} updated`);

  await expect
    .poll(() => savedDraftTexts(page, firstName))
    .toEqual([`${firstText} updated`]);
  await expect
    .poll(() => savedDraftTexts(page, secondName))
    .toEqual([`${secondText} independently`]);
  await page.reload();

  await expect(editor).toHaveText(`${firstText} updated`);
  await switchDocument(page, secondName);
  await expect(editor).toHaveText(`${secondText} independently`);
  await switchDocument(page, firstName);
  await expect(editor).toHaveText(`${firstText} updated`);
});

test("splitting before autosave preserves live text and syncs edits in both directions", async ({
  page,
}) => {
  const start = new Date("2026-10-18T12:00:00Z");
  await page.clock.install({ time: start });
  await page.goto("/");
  const name = await createDraft(page);
  const editors = visibleEditors(page);
  const original = "2026-10-18: Shared document";
  await editors.fill(original);
  await expect.poll(() => savedDraftTexts(page, name)).toEqual([original]);

  // Freeze timers after startup and the initial save. UI actions cannot race
  // the 1.5-second autosave debounce, even on a slow CI worker.
  await page.clock.pauseAt(new Date(start.getTime() + 60_000));
  const first = editors.nth(0);
  await first.press("End");
  await first.pressSequentially(" unsaved");
  const unsaved = `${original} unsaved`;
  await expect(first).toHaveText(unsaved);
  expect(await savedDraftTexts(page, name)).toEqual([original]);

  await page.getByRole("button", { name: "Split pane", exact: true }).click();
  await expect(editors).toHaveText([unsaved, unsaved]);
  expect(await savedDraftTexts(page, name)).toEqual([original, original]);

  const second = editors.nth(1);
  await second.press("End");
  await second.pressSequentially(" from right");
  const fromRight = `${unsaved} from right`;
  await expect(editors).toHaveText([fromRight, fromRight]);

  await first.press("End");
  await first.pressSequentially(" from left");
  const finalText = `${fromRight} from left`;
  await expect(editors).toHaveText([finalText, finalText]);
  expect(await savedDraftTexts(page, name)).toEqual([original, original]);

  await page.clock.runFor(2_000);
  await expect
    .poll(() => savedDraftTexts(page, name))
    .toEqual([finalText, finalText]);
  await page.clock.resume();
  await page.reload();
  await expect(editors).toHaveText([finalText, finalText]);
});
