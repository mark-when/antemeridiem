import { describe, expect, it } from "vitest";
import { extractSnippet, pathTokenizer } from "@/Search/searchUtils";
import {
  clearFileSearchRoot,
  getIndexedFileByDisplayName,
  indexFileHandle,
  suggestFiles,
} from "@/Search/useFileSearch";

describe("searchUtils", () => {
  it("tokenizes path segments and extensions", () => {
    expect(pathTokenizer("Projects/2026/meeting-notes.mw")).toEqual([
      "projects",
      "2026",
      "meeting",
      "notes",
      "mw",
    ]);
  });

  it("tokenizes camelCase filenames", () => {
    expect(pathTokenizer("myProjectNotes.md")).toEqual([
      "my",
      "project",
      "notes",
      "md",
    ]);
  });

  it("extracts snippet + counts matches", () => {
    const content =
      "Line one\nThis is a meeting note. Another meeting here.\nLast line";
    const { snippet, matchCount } = extractSnippet(content, "meeting");
    expect(matchCount).toBe(2);
    expect(snippet.toLowerCase()).toContain("meeting");
  });
});

describe("useFileSearch (metadata)", () => {
  it("suggestFiles finds prefix matches", () => {
    const rootId = "test-root-suggest";

    indexFileHandle({
      key: `${rootId}|Projects/2026/meeting-notes.mw`,
      name: "meeting-notes.mw",
      displayName: "Root/Projects/2026/meeting-notes.mw",
      rootId,
      relativePath: "Projects/2026/meeting-notes.mw",
      handle: { kind: "file" } as any,
    });

    const results = suggestFiles("meet", { limit: 10, rootId });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toContain("meeting");

    clearFileSearchRoot(rootId);
  });

  it("getIndexedFileByDisplayName is case-insensitive", () => {
    const rootId = "test-root-display";

    indexFileHandle({
      key: `${rootId}|notes.mw`,
      name: "notes.mw",
      displayName: "Root/Notes.mw",
      rootId,
      relativePath: "notes.mw",
      handle: { kind: "file" } as any,
    });

    const meta = getIndexedFileByDisplayName("root/notes.mw");
    expect(meta?.key).toBe(`${rootId}|notes.mw`);

    clearFileSearchRoot(rootId);
  });
});
