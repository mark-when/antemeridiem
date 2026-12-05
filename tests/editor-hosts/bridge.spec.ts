import { test, expect, send, messages } from "./fixtures";

test("native parse summaries follow edits and document format", async ({
  host,
  page,
}) => {
  const source = "2026-10-27: Milestone";
  await host.load(source);
  const latestSummary = async () =>
    (await messages(page, "parseResult")).at(-1)?.payload;
  await expect.poll(latestSummary).toEqual({ eventCount: 1, messages: [] });
  await send(page, {
    type: "replace",
    payload: {
      from: source.length,
      to: source.length,
      text: "\n2026-10-28: Next",
    },
  });
  await expect.poll(latestSummary).toEqual({ eventCount: 2, messages: [] });
  await host.load("# Markdown", "markdown");
  await expect.poll(latestSummary).toEqual({ eventCount: null, messages: [] });
});

test("bridge replacement and selection use UTF-16 offsets and report state", async ({
  host,
  page,
}) => {
  await host.load("A😀B");
  await send(page, { type: "replace", payload: { from: 1, to: 3, text: "é" } });
  await expect(host.editor).toHaveText("AéB");
  await send(page, { type: "select", payload: { from: -10, to: 100 } });
  await send(page, { type: "command", payload: { name: "getState" } });
  expect((await messages(page, "state")).at(-1)?.payload).toEqual({
    text: "AéB",
    selection: { from: 0, to: 3 },
  });
  expect((await messages(page, "textChanged")).at(-1)?.payload).toEqual({
    text: "AéB",
  });
  expect((await messages(page, "selectionChanged")).at(-1)?.payload).toEqual({
    from: 0,
    to: 3,
  });
});

test("opening another note discards the previous note's undo history", async ({
  host,
}) => {
  await host.load("First note");
  await host.editor.fill("First note edited");
  await host.load("Second note");
  await host.undo();
  await expect(host.editor).toHaveText("Second note");
});

test("native appearance commands apply font size and theme without changing text", async ({
  host,
  page,
}) => {
  await host.load("2026-10-27: Appearance");
  await send(page, {
    type: "editorAppearance",
    payload: { font: "system-ui", fontSize: 18 },
  });
  await expect(page.locator(".cm-editor")).toHaveCSS("font-size", "18px");
  await send(page, { type: "appearance", payload: { theme: "dark" } });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(host.editor).toHaveText("2026-10-27: Appearance");
});
