import { describe, expect, it } from "vitest";
import { isEvent, parse } from "@markwhen/parser";
import {
  BUNDLED_VIEW_IDS,
  buildViewStates,
  checkDocument,
  escapeScriptJson,
  exportIcal,
  exportJson,
  importIcal,
  normalizeSort,
  renderSelfContainedHtml,
  resolvePreferredView,
} from "./export";

const SAMPLE_DOC = [
  "---",
  "title: Project Plan",
  "preferredView: calendar",
  "#launch: red",
  "---",
  "",
  "2025-03-01: Launch #launch",
  "2025-01-15: Kickoff #planning",
  "2025-02-01: General check-in",
].join("\n");

describe("core/export", () => {
  it("exports bundled view ids and normalizes sort values", () => {
    expect(BUNDLED_VIEW_IDS).toEqual(["timeline", "calendar", "resume"]);
    expect(normalizeSort("asc")).toBe("down");
    expect(normalizeSort("desc")).toBe("up");
    expect(normalizeSort("down")).toBe("down");
    expect(normalizeSort("up")).toBe("up");
    expect(normalizeSort("none")).toBe("none");
    expect(normalizeSort(undefined)).toBe("none");
  });

  it("builds view states with filtering, sorting, colorMap, and dark mode", () => {
    const state = buildViewStates(SAMPLE_DOC, {
      tags: ["#launch"],
      includeUntagged: true,
      sort: "asc",
      isDark: true,
    });

    expect(state.appState.isDark).toBe(true);
    expect(state.appState.colorMap.default.launch).toBe("212, 50, 56");
    expect(state.markwhenState.rawText).toBe(SAMPLE_DOC);

    const titles = (state.markwhenState.transformed?.children ?? []).map((n) =>
      isEvent(n) ? n.firstLine.restTrimmed : ""
    );
    expect(titles).toEqual(["General check-in", "Launch"]);
  });

  it("keeps all events when includeUntagged is set without tags", () => {
    const state = buildViewStates(SAMPLE_DOC, {
      includeUntagged: true,
    });
    expect(state.markwhenState.transformed?.children).toHaveLength(3);
  });

  it("resolves preferredView from document header with fallback", () => {
    expect(resolvePreferredView(parse(SAMPLE_DOC))).toBe("calendar");
    expect(
      resolvePreferredView(parse("preferredView: resume\n\n2025: Event"))
    ).toBe("resume");
    expect(
      resolvePreferredView(parse("preferredView: unknown\n\n2025: Event"), "resume")
    ).toBe("resume");
    expect(resolvePreferredView(parse("2025: Event"))).toBe("timeline");
  });

  it("escapes script-breaking characters in escapeScriptJson", () => {
    const payload = {
      text: "</script><script>alert('xss')</script> & \u2028\u2029",
    };
    const escaped = escapeScriptJson(payload);
    expect(escaped).not.toContain("</script>");
    expect(escaped).not.toContain("<");
    expect(escaped).not.toContain(">");
    expect(escaped).not.toContain("&");
    expect(escaped).not.toContain("\u2028");
    expect(escaped).not.toContain("\u2029");
    expect(JSON.parse(escaped)).toEqual(payload);
  });

  it("renders self-contained HTML safely with title, favicon, wssUrl, and script escaping", () => {
    const trickyDoc = [
      "---",
      "title: Q1 & <Launch> Plan $&",
      "---",
      "2025-01-01: Beware </script><script>alert(1)</script> and $& $$ $'",
    ].join("\n");
    const state = buildViewStates(trickyDoc, { isDark: true });
    const template = [
      "<!DOCTYPE html>",
      "<html>",
      "<head>",
      '<meta charset="UTF-8" />',
      '<link rel="icon" href="/favicon.ico" />',
      "<title>Markwhen Timeline</title>",
      '<script type="module">const x = "<title>KeepMe</title>";</script>',
      "</head>",
      "<body></body>",
      "</html>",
    ].join("\n");

    const html = renderSelfContainedHtml(template, state, {
      favicon: "/custom.svg?v=1&t=2",
      wssUrl: "ws://localhost:3001",
    });

    // Title replaced and escaped, without touching script body
    expect(html).toContain("<title>Q1 &amp; &lt;Launch&gt; Plan $&amp;</title>");
    expect(html).toContain('const x = "<title>KeepMe</title>";');

    // Favicon replaced and escaped
    expect(html).toContain('<link rel="icon" href="/custom.svg?v=1&amp;t=2" />');
    expect(html).not.toContain('href="/favicon.ico"');

    // View Protocol v2 theme CSS vars, root attributes, and bootstrap globals
    expect(html).toContain('<html data-theme="dark" class="dark">');
    expect(html).toContain("<style data-mw-theme>:root {");
    expect(html).toContain("--mw-bg-primary: #27272a;");
    expect(html).toContain("window.__markwhen_initial_theme =");
    expect(html).toContain("window.__markwhen_initial_document =");

    // Injected script appears before module script and has no raw </script> breakout
    const injectedIndex = html.indexOf("window.__markwhen_initial_theme =");
    const moduleIndex = html.indexOf('<script type="module">');
    expect(injectedIndex).toBeGreaterThan(-1);
    expect(injectedIndex).toBeLessThan(moduleIndex);
    expect(html).toContain("window.__markwhen_initial_state =");
    expect(html).toContain("window.__markwhen_initial_app_state =");
    expect(html).toContain('window.__markwhen_wss_url = "ws://localhost:3001";');
    expect(html).not.toContain("Beware </script>");
    expect(html).toContain("Beware \\u003c/script\\u003e");
  });

  it("exports JSON as raw ParseResult by default and includes transformed state when requested", () => {
    const rawJson = exportJson(SAMPLE_DOC);
    const parsedRaw = JSON.parse(rawJson);
    expect(parsedRaw.header.title).toBe("Project Plan");
    expect(parsedRaw.events.children).toHaveLength(3);
    expect(parsedRaw.transformed).toBeUndefined();

    const prettyTransformed = exportJson(SAMPLE_DOC, {
      pretty: true,
      tags: ["launch"],
      transformed: true,
      isDark: true,
    });
    expect(prettyTransformed).toContain("\n  ");
    const parsedTransformed = JSON.parse(prettyTransformed);
    expect(parsedTransformed.transformed.children).toHaveLength(1);
    expect(parsedTransformed.appState.isDark).toBe(true);
    expect(parsedTransformed.appState.colorMap.default.launch).toBe(
      "212, 50, 56"
    );
  });

  it("exports to iCal and imports iCal back to Markwhen", () => {
    const ics = exportIcal(SAMPLE_DOC);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("NAME:Project Plan");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("SUMMARY:Launch");
    expect(ics).toContain("END:VCALENDAR");

    const importedMw = importIcal(ics);
    expect(importedMw).toContain("Launch");
    expect(importedMw).toContain("Kickoff");

    const reparsed = parse(importedMw);
    expect(reparsed.events.children).toHaveLength(3);
  });

  it("checks valid and invalid documents and counts nested events", () => {
    const clean = checkDocument(
      [
        "section Group",
        "2025-01-01: Event one",
        "2025-02-01: Event two",
        "2025-03-01: Event three",
        "endSection",
      ].join("\n")
    );
    expect(clean.ok).toBe(true);
    expect(clean.diagnostics).toEqual([]);
    expect(clean.eventCount).toBe(3);

    const invalid = checkDocument(
      [
        "2025-01-01: Valid event",
        "2025-06-01 / 2025-01-01: Backwards range",
      ].join("\n")
    );
    expect(invalid.ok).toBe(false);
    expect(invalid.diagnostics.length).toBeGreaterThan(0);
    expect(invalid.diagnostics[0].type).toBe("error");
    expect(invalid.diagnostics[0].line).toBe(2);
    expect(invalid.diagnostics[0].from).toBe("2025-01-01: Valid event\n".length);
    expect(invalid.eventCount).toBe(2);
  });
});
