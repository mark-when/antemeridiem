import { describe, expect, it } from "vitest";
import { COLORS, HUMAN_COLORS, parse } from "@markwhen/parser";
import { buildColorMap, colorMapAndRangesFromMarkwhen } from "./colorMap";
import { defaultSourceName } from "./transform";

describe("core/colorMap", () => {
  it("resolves human color names, hex colors, and sequential default palette colors", () => {
    const parsed = parse(
      [
        "---",
        "#work: blue",
        "#custom: #ff00aa",
        "#short: #0f8",
        "---",
        "2025-01-01: First #work #custom #short #auto1 #auto2 #work",
      ].join("\n")
    );

    const [map, ranges, nextIndex] = colorMapAndRangesFromMarkwhen(parsed, 0);
    expect(map.work).toBe(COLORS[HUMAN_COLORS.indexOf("blue")]);
    expect(map.custom).toBe("255, 0, 170");
    expect(map.short).toBe("0, 255, 136");
    expect(map.auto1).toBe(COLORS[0]);
    expect(map.auto2).toBe(COLORS[1]);
    expect(nextIndex).toBe(2);
    expect(ranges.length).toBeGreaterThanOrEqual(6);
  });

  it("builds a combined ColorMap across default document and imports", () => {
    const mainDoc = parse("2025-01-01: Main #alpha");
    const importedDoc = parse("2025-01-02: Imported #beta");

    const colorMap = buildColorMap(mainDoc, [["imported.mw", importedDoc]]);
    expect(colorMap[defaultSourceName]).toEqual({ alpha: COLORS[0] });
    expect(colorMap["imported.mw"]).toEqual({ beta: COLORS[1] });
  });
});
