import { describe, expect, it } from "vitest";
import { Event, EventGroup, isEvent, parse } from "@markwhen/parser";
import {
  cliSortToTransformSort,
  defaultSourceName,
  transformRoot,
  type Sourced,
} from "./transform";

const eventTitles = (group?: Sourced<EventGroup>): string[] => {
  if (!group) return [];
  const titles: string[] = [];
  for (const child of group.children) {
    if (isEvent(child)) {
      titles.push(child.firstLine.restTrimmed);
    } else {
      titles.push(...eventTitles(child));
    }
  }
  return titles;
};

describe("core/transform", () => {
  it("maps CLI sort values to transform sort directions", () => {
    expect(cliSortToTransformSort("asc")).toBe("down");
    expect(cliSortToTransformSort("desc")).toBe("up");
    expect(cliSortToTransformSort("none")).toBe("none");
    expect(cliSortToTransformSort(undefined)).toBe("none");
  });

  it("assigns default source and originalPath when unfiltered", () => {
    const parsed = parse("2025-05-01: May\n2025-01-01: Jan");
    const result = transformRoot(
      parsed.events as Sourced<EventGroup>,
      [],
      {},
      false,
      "none"
    );
    expect(result).toBeDefined();
    expect(eventTitles(result)).toEqual(["May", "Jan"]);
    expect(result!.children[0].source).toBe(defaultSourceName);
    expect(result!.children[0].originalPath).toEqual([0]);
    expect(result!.children[1].originalPath).toEqual([1]);
  });

  it("sorts ascending (down) and descending (up), including groups", () => {
    const doc = [
      "2025-06-01: Mid",
      "section Late section",
      "2026-02-01: Late B",
      "2026-01-01: Late A",
      "endSection",
      "section Early section",
      "2024-03-01: Early",
      "endSection",
    ].join("\n");

    const ascParsed = parse(doc);
    const asc = transformRoot(
      ascParsed.events as Sourced<EventGroup>,
      [],
      {},
      false,
      "down"
    );
    expect(eventTitles(asc)).toEqual(["Early", "Mid", "Late A", "Late B"]);

    const descParsed = parse(doc);
    const desc = transformRoot(
      descParsed.events as Sourced<EventGroup>,
      [],
      {},
      false,
      "up"
    );
    expect(eventTitles(desc)).toEqual(["Late B", "Late A", "Mid", "Early"]);
  });

  it("filters by tags with filterUntagged=false", () => {
    const parsed = parse(
      [
        "2025-01-01: Work task #work",
        "2025-01-02: Personal task #personal",
        "2025-01-03: Untagged task",
      ].join("\n")
    );
    const filtered = transformRoot(
      parsed.events as Sourced<EventGroup>,
      [],
      { [defaultSourceName]: ["work"] },
      false,
      "none"
    );
    expect(eventTitles(filtered)).toEqual(["Work task"]);
  });

  it("includes untagged alongside matched tags when filterUntagged=true", () => {
    const parsed = parse(
      [
        "2025-01-01: Work task #work",
        "2025-01-02: Personal task #personal",
        "2025-01-03: Untagged task",
      ].join("\n")
    );
    const filtered = transformRoot(
      parsed.events as Sourced<EventGroup>,
      [],
      { [defaultSourceName]: ["work"] },
      true,
      "none"
    );
    expect(eventTitles(filtered)).toEqual(["Work task", "Untagged task"]);
  });

  it("shows only untagged events when filterUntagged=true and no tags are selected", () => {
    const parsed = parse(
      [
        "2025-01-01: Tagged #work",
        "2025-01-02: Untagged",
      ].join("\n")
    );
    const filtered = transformRoot(
      parsed.events as Sourced<EventGroup>,
      [],
      {},
      true,
      "none"
    );
    expect(eventTitles(filtered)).toEqual(["Untagged"]);
  });

  it("merges imports and applies per-source filters", () => {
    const mainDoc = parse("2025-01-01: Main #keep\n2025-01-02: Main drop #drop");
    const importedDoc = parse(
      "2025-01-03: Imported #ok\n2025-01-04: Imported drop #no"
    );
    const result = transformRoot(
      mainDoc.events as Sourced<EventGroup>,
      [["ext.mw", importedDoc]],
      { [defaultSourceName]: ["keep"], "ext.mw": ["ok"] },
      false,
      "none"
    );
    expect(eventTitles(result)).toEqual(["Main", "Imported"]);
    expect((result!.children[0] as Sourced<Event>).source).toBe(
      defaultSourceName
    );
    expect((result!.children[1] as Sourced<Event>).source).toBe("ext.mw");
  });

  it("returns undefined when all events are filtered out or document is empty", () => {
    const parsed = parse("2025-01-01: Only work #work");
    const none = transformRoot(
      parsed.events as Sourced<EventGroup>,
      [],
      { [defaultSourceName]: ["missing"] },
      false,
      "none"
    );
    expect(none).toBeUndefined();

    const empty = parse("");
    expect(
      transformRoot(
        empty.events as Sourced<EventGroup>,
        [],
        {},
        false,
        "none"
      )
    ).toBeUndefined();
  });
});
