import { EditorView } from "@codemirror/view";
import { isEvent, parse, toDateRange } from "@markwhen/parser";
import { Settings } from "luxon";
import { createPinia, setActivePinia } from "pinia";
import { effectScope, ref, shallowRef } from "vue";
import { describe, expect, it, vi } from "vitest";
import { Page } from "@/Pages/src/Page";
import { DraftStorage } from "@/Storage/Storager";
import { useCodeMirror } from "./useCodeMirror";

// The Markdown plugins use extensionless imports that Node cannot resolve.
vi.mock("@retronav/ixora", () => ({
  headingSlugField: {},
  imagePreview: {},
  blockquote: vi.fn(),
  codeblock: vi.fn(),
  headings: vi.fn(),
  hideMarks: vi.fn(),
  lists: vi.fn(),
  image: vi.fn(),
  htmlBlock: {},
}));

function edit(datePart: string, moveStart: number, moveEnd: number) {
  const doc = `2026-01-01 / 2026-01-03: A
id: a
2026-01-17 / 2026-01-18: B
id: b
${datePart}: Task
id: task`;
  const page = new Page(
    new DraftStorage({
      name: "test.mw",
      startingText: doc,
      lastUsedKey: undefined,
    }),
  );
  const timeline = page.storage.initiallyParsed!;
  const event = timeline.events.children[2];
  if (!isEvent(event)) throw new Error("Expected a task");
  const original = toDateRange(event.dateRangeIso);
  const range = {
    fromDateTime: original.fromDateTime.plus({ days: moveStart }),
    toDateTime: original.toDateTime.plus({ days: moveEnd }),
  };
  const scope = effectScope();
  setActivePinia(createPinia());
  vi.stubGlobal("localStorage", { getItem: vi.fn(), setItem: vi.fn() });
  const view = new EditorView({ doc });
  try {
    // Editing a range only needs the page, timeline and detail watcher.
    const editor = scope.run(() =>
      useCodeMirror(
        ...([
          page,
          shallowRef(timeline),
          undefined,
          { detailEventPath: ref() },
        ] as unknown as Parameters<typeof useCodeMirror>),
      ),
    )!;
    editor.editorView.value = view;
    editor.editEventDateRange(event, range, "day", undefined);
    const updated = parse(view.state.doc.toString());
    expect(updated.parseMessages).toEqual([]);
    const task = updated.events.children[2];
    if (!isEvent(task)) throw new Error("Lost the task");
    expect(task.id).toBe("task");
    expect(task.firstLine.restTrimmed).toBe("Task");
    const actual = toDateRange(task.dateRangeIso);
    expect(+actual.fromDateTime).toBe(+range.fromDateTime);
    expect(+actual.toDateTime).toBe(+range.toDateTime);
    return task;
  } finally {
    scope.stop();
    view.destroy();
    vi.unstubAllGlobals();
  }
}

describe("editing relative event dates", () => {
  it("keeps four weeks relative when dragging across a month boundary", () => {
    const task = edit("after !a 4 weeks", 1, 1);
    expect(task.fromRelativeTo?.path).toEqual([0]);
    expect(task.firstLine.datePart).toBe("after !a 1 day / 4 weeks");
  });

  it.each([
    [0, 1],
    [1, 1],
    [1, 0],
  ])(
    "keeps an end reference with a timed start (start %i, end %i)",
    (from, to) => {
      const task = edit("2026-01-08 10:00 / !b", from, to);
      expect(task.toRelativeTo?.path).toEqual([1]);
      expect(task.firstLine.datePart).toContain("10:00 / !b");
    },
  );

  it("preserves both anchors when moving a range by four weeks", () => {
    const task = edit("!a / !b", 28, 28);
    expect(task.fromRelativeTo?.path).toEqual([0]);
    expect(task.toRelativeTo?.path).toEqual([1]);
    expect(task.firstLine.datePart).toBe("!a 4 weeks / !b 4 weeks");
  });

  it("keeps the original date format when only the end moves", () => {
    const task = edit("1/8/2026 10:30 - !b", 0, 1);
    expect(task.firstLine.datePart).toBe("1/8/2026 10:30 - !b 1 day");
    expect(task.toRelativeTo?.path).toEqual([1]);
  });

  it("writes parseable units and digits in a non-English locale", () => {
    const locale = Settings.defaultLocale;
    try {
      Settings.defaultLocale = "ar-EG";
      const task = edit("after !a 1 week", 0, 7);
      expect(task.firstLine.datePart).toBe("after !a / 2 weeks");
      expect(task.fromRelativeTo?.path).toEqual([0]);
    } finally {
      Settings.defaultLocale = locale;
    }
  });
});
