import { createHash } from "node:crypto";
import {
  createDraft,
  documentPanes,
  expect,
  savedDraftTexts,
  switchDocument,
  test,
} from "./fixtures";

type Model = {
  documents: { name: string; text: string }[];
  panes: { tabs: number[]; active: number }[];
};

type Action =
  | { kind: "create"; pane: number }
  | { kind: "type"; pane: number; text: string }
  | { kind: "switch"; pane: number; document: number }
  | { kind: "split"; pane: number }
  | { kind: "save" }
  | { kind: "reload" };

// Stable choices without a dependency or a global Math.random override. The
// seed controls commands and input; app-generated filenames are opaque IDs.
const choicesFor = (seed: string) => {
  let index = 0;
  return (count: number) =>
    createHash("sha256").update(`${seed}:${index++}`).digest().readUInt32LE(0) %
    count;
};

const seeds = process.env.EDITOR_SEQUENCE_SEED
  ? [process.env.EDITOR_SEQUENCE_SEED]
  : ["documents-1", "documents-2", "documents-3"];

for (const seed of seeds) {
  test(`generated document and pane sequence (${seed})`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(60_000);
    const choose = choicesFor(seed);
    const model: Model = { documents: [], panes: [{ tabs: [], active: -1 }] };
    const actions: Action[] = [];
    const start = new Date("2026-10-18T12:00:00Z");
    await page.clock.install({ time: start });
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "New .mw", exact: true }),
    ).toBeVisible();
    await page.clock.pauseAt(new Date(start.getTime() + 60_000));

    const editorIn = (pane: number) =>
      documentPanes(page).nth(pane).locator(".cm-content:visible");

    const assertVisibleText = async () => {
      await expect(documentPanes(page)).toHaveCount(model.panes.length);
      for (const [index, pane] of model.panes.entries()) {
        await expect(editorIn(index)).toHaveText(
          model.documents[pane.active].text,
        );
      }
    };

    const save = async () => {
      // The only clock advances are explicit saves. Every other action runs
      // against live, unsaved state, including creating and switching tabs.
      await page.clock.fastForward(2_000);
      for (const [id, document] of model.documents.entries()) {
        const copies = model.panes.filter((pane) =>
          pane.tabs.includes(id),
        ).length;
        await expect
          .poll(() => savedDraftTexts(page, document.name))
          .toEqual(Array(copies).fill(document.text));
      }
    };

    const run = async (action: Action) => {
      actions.push(action);
      await test.step(`${actions.length}: ${JSON.stringify(action)}`, async () => {
        switch (action.kind) {
          case "create": {
            const id = model.documents.length;
            const name = await createDraft(page, action.pane);
            expect(
              model.documents.map((document) => document.name),
            ).not.toContain(name);
            const text = `2026-10-18: Sequence document ${id}`;
            await editorIn(action.pane).fill(text);
            model.documents.push({ name, text });
            model.panes[action.pane].tabs.push(id);
            model.panes[action.pane].active = id;
            break;
          }
          case "type": {
            const editor = editorIn(action.pane);
            await editor.press("End");
            await editor.pressSequentially(action.text);
            model.documents[model.panes[action.pane].active].text +=
              action.text;
            break;
          }
          case "switch": {
            await switchDocument(
              page,
              model.documents[action.document].name,
              action.pane,
            );
            model.panes[action.pane].active = action.document;
            break;
          }
          case "split": {
            await editorIn(action.pane).click();
            await documentPanes(page)
              .nth(action.pane)
              .getByRole("button", { name: "Split pane", exact: true })
              .click();
            const id = model.panes[action.pane].active;
            model.panes.push({ tabs: [id], active: id });
            break;
          }
          case "save":
            await save();
            break;
          case "reload": {
            // Reload is permitted after a completed save, rather than assuming
            // the editor promises to persist before its debounce has run.
            await save();
            await page.clock.resume();
            await page.reload();
            await assertVisibleText();
            const now = await page.evaluate(() => Date.now());
            await page.clock.pauseAt(new Date(now + 1_000));
            break;
          }
        }
        await assertVisibleText();
      });
    };

    try {
      // Every seed crosses each boundary at least once before exploration:
      // unsaved document switches, splitting, editing a shared document from
      // the other pane, then saving and restoring the entire layout.
      await run({ kind: "create", pane: 0 });
      await run({ kind: "create", pane: 0 });
      await run({ kind: "type", pane: 0, text: " B" });
      await run({ kind: "switch", pane: 0, document: 0 });
      await run({ kind: "type", pane: 0, text: " A" });
      await run({ kind: "split", pane: 0 });
      await run({ kind: "type", pane: 1, text: " shared" });
      await run({ kind: "switch", pane: 0, document: 1 });
      await run({ kind: "save" });
      await run({ kind: "reload" });

      for (let step = 0; step < 20; step++) {
        const pane = choose(model.panes.length);
        const candidates: Action[] = [
          {
            kind: "type",
            pane,
            text: [" café", " #tag", " revised", " 🚀"][choose(4)],
          },
          { kind: "save" },
          { kind: "reload" },
          ...model.panes[pane].tabs
            .filter((id) => id !== model.panes[pane].active)
            .map((document): Action => ({ kind: "switch", pane, document })),
        ];
        if (model.documents.length < 4) {
          candidates.push({ kind: "create", pane });
        }
        await run(candidates[choose(candidates.length)]);
      }
      await run({ kind: "reload" });
      // Visit every tab: hidden documents must also restore correctly.
      for (const [pane, state] of model.panes.entries()) {
        for (const document of state.tabs) {
          await run({ kind: "switch", pane, document });
        }
      }
    } finally {
      await testInfo.attach("editor-sequence.json", {
        body: JSON.stringify({ seed, actions, expected: model }, null, 2),
        contentType: "application/json",
      });
      await page.clock.resume();
    }
  });
}
