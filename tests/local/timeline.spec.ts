import type { Page } from "@playwright/test";
import {
  documentPanes,
  expect,
  savedDraftTexts,
  test,
  visibleEditors,
} from "./fixtures";

test.use({ viewport: { width: 1440, height: 1000 } });

const openTimeline = async (page: Page) => {
  // Pin "now" for the view's public 30-day range control; timers stay real.
  await page.clock.setFixedTime(new Date("2026-10-18T12:00:00Z"));
  await page.goto("/");
  await page.getByRole("button", { name: "View an example timeline" }).click();
  const editor = visibleEditors(page);
  await expect(editor).toContainText("This example timeline showcases");
  const name = (
    await page.locator("#sidebarPanel").getByRole("treeitem").last().innerText()
  ).trim();
  const frame = page.frameLocator(
    'iframe[src*="/_bundled-views/timeline/index.html"]:visible',
  );
  return { editor, frame, name };
};

test("typing and changing source updates the bundled timeline's event labels and dates", async ({
  page,
}) => {
  const { editor, frame, name } = await openTimeline(page);
  const initial = "ranges: [30 days]\n\n2026-10-25: Follow up";
  await editor.fill(initial);
  await editor.press("ControlOrMeta+End");
  await editor.press("Enter");
  const originalEvent = "2026-10-10 / 2026-10-20: Release window";
  await editor.pressSequentially(originalEvent);

  const originalRow = frame.locator(".eventRow").filter({
    has: frame.getByText("Release window", { exact: true }),
  });
  await expect(originalRow.locator(".eventDate")).toHaveText(
    "2026-10-10 / 2026-10-20",
  );
  await expect(frame.locator(".eventRow")).toHaveCount(2);

  await editor.press("Home");
  await editor.press("Shift+End");
  const updatedEvent = "2026-10-12 / 2026-10-22: Revised release";
  await editor.pressSequentially(updatedEvent);
  const updatedRow = frame.locator(".eventRow").filter({
    has: frame.getByText("Revised release", { exact: true }),
  });
  await expect(updatedRow.locator(".eventDate")).toHaveText(
    "2026-10-12 / 2026-10-22",
  );
  await expect(originalRow).toHaveCount(0);
  await expect(frame.locator(".eventRow")).toHaveCount(2);

  const expected = `${initial}\n${updatedEvent}`;
  await expect
    .poll(() => savedDraftTexts(page, name))
    .toEqual([expected, expected]);
  await page.reload();
  await expect(editor).toContainText(updatedEvent);
  await expect(updatedRow.locator(".eventDate")).toHaveText(
    "2026-10-12 / 2026-10-22",
  );
});

for (const gesture of ["move", "resize"] as const) {
  test(`${gesture} in the bundled timeline updates source dates and preserves unrelated text after reload`, async ({
    page,
  }) => {
    const { editor, frame, name } = await openTimeline(page);
    const dateRange = "2026-10-10 / 2026-10-20";
    const source = `ranges: [30 days]\n\n${dateRange}: Release window\nKeep this note unchanged.\n\n2026-10-25: Follow up`;
    await editor.fill(source);
    await frame.getByRole("button", { name: "30 days", exact: true }).click();
    const row = frame.locator(".eventRow").filter({
      has: frame.getByText("Release window", { exact: true }),
    });
    const referenceRow = frame.locator(".eventRow").filter({
      has: frame.getByText("Follow up", { exact: true }),
    });
    const bar = row.locator(".eventBar").first();
    // Wait for the zoom to settle. Calibrate against two known dates, so the
    // gesture is independent of viewport size and the timeline's pixel scale.
    await expect
      .poll(async () => (await bar.boundingBox())?.width ?? 0)
      .toBeGreaterThan(50);
    await row.locator(".eventBarAndTitle").hover();
    const handle =
      gesture === "move"
        ? row.getByTitle("Drag to move", { exact: true })
        : row.locator(".eventBar button").last().locator("div").last();
    await expect(handle).toBeVisible();
    const bounds = (await bar.boundingBox())!;
    const reference = (await referenceRow
      .locator(".eventBar")
      .first()
      .boundingBox())!;
    const pixelsPerDay = (reference.x - bounds.x) / 15;
    const handleBounds = (await handle.boundingBox())!;
    const x = handleBounds.x + handleBounds.width / 2;
    const y = handleBounds.y + handleBounds.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    // Resize snaps down to a day. Land inside the target day rather than on
    // its subpixel boundary; moving rounds to the nearest day instead.
    const days = gesture === "resize" ? 3.25 : 3;
    await page.mouse.move(x + pixelsPerDay * days, y, { steps: 12 });
    await page.mouse.up();

    const updatedRange =
      gesture === "move"
        ? "2026-10-13 / 2026-10-23"
        : "2026-10-10 / 2026-10-23";
    await expect(editor).toContainText(`${updatedRange}: Release window`);
    await expect(row.locator(".eventDate")).toHaveText(updatedRange);
    // Exact durable text catches changes to notes, header, whitespace, and the
    // other event as well as checking that the gesture really autosaved.
    const expected = source.replace(dateRange, updatedRange);
    await expect
      .poll(() => savedDraftTexts(page, name))
      .toEqual([expected, expected]);
    await page.reload();
    await expect(editor).toContainText(`${updatedRange}: Release window`);
    await expect(row.locator(".eventDate")).toHaveText(updatedRange);
    await expect
      .poll(() => savedDraftTexts(page, name))
      .toEqual([expected, expected]);
  });
}

test("reload restores each pane's view, including a reversed timeline/editor split", async ({
  page,
}) => {
  const { editor, name } = await openTimeline(page);
  const text = "2026-10-18: Restore split layout";
  await editor.fill(text);
  await expect.poll(() => savedDraftTexts(page, name)).toEqual([text, text]);

  const assertLayout = async (editorIndex: number) => {
    await expect(documentPanes(page)).toHaveCount(2);
    const source = documentPanes(page).nth(editorIndex);
    const timeline = documentPanes(page).nth(1 - editorIndex);
    await expect(source.locator(".cm-content:visible")).toHaveText(text);
    await expect(source.locator("iframe:visible")).toHaveCount(0);
    await expect(timeline.locator(".cm-content:visible")).toHaveCount(0);
    await expect(
      timeline
        .frameLocator(
          'iframe[src*="/_bundled-views/timeline/index.html"]:visible',
        )
        .getByText("Restore split layout", { exact: true }),
    ).toBeVisible();
  };

  await assertLayout(0);
  await page.reload();
  await assertLayout(0);

  for (const [index, view] of ["Timeline view", "Editor"].entries()) {
    const pane = documentPanes(page).nth(index);
    await pane.getByRole("button", { name: `* ${name}`, exact: true }).click();
    await pane.getByRole("button", { name: view, exact: true }).click();
  }
  await assertLayout(1);
  await page.reload();
  await assertLayout(1);
});
