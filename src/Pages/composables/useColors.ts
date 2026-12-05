import type { useMarkwhen } from "@/Markwhen/useMarkwhen";
import type { useImports } from "./useImports";
import { COLORS, HUMAN_COLORS, hexToRgb } from "@/utilities/colorUtils";
import { RangeType, type Timeline } from "@markwhen/parser";
import { computed } from "vue";

export type ColorMap = Record<string, Record<string, string>>;

type Mw = ReturnType<typeof useMarkwhen>;
type Imports = ReturnType<typeof useImports>;

const truthyMap = <T, R>(arr: T[], filterMap: (value: T) => R | undefined) =>
  arr.flatMap((v) => {
    const result = filterMap(v);
    if (!!result) {
      return [result];
    }
    return [];
  });

export function colorMapAndRangesFromMarkwhen(
  timeline: Timeline,
  colorIndex: number
) {
  const map = {} as Record<string, string>;
  const ranges = timeline.ranges.flatMap((r) => {
    if (r.type !== RangeType.Tag) {
      return [];
    }
    if (map[r.content.tag]) {
      r.content.color = map[r.content.tag];
      return [r];
    }
    const headerDefinition =
      r.content?.tag && timeline.header[")" + r.content.tag];
    let tagColorDefintion: string | undefined;
    tagColorDefintion =
      !!headerDefinition &&
      ((typeof headerDefinition === "string" && headerDefinition) ||
        (typeof headerDefinition === "object" && headerDefinition.color));
    if (tagColorDefintion) {
      const humanColorIndex = HUMAN_COLORS.indexOf(tagColorDefintion);
      if (humanColorIndex === -1) {
        const rgb = hexToRgb(tagColorDefintion);
        if (rgb) {
          r.content.color = rgb;
        } else {
          r.content.color = COLORS[colorIndex++ % COLORS.length];
        }
      } else {
        r.content.color = COLORS[humanColorIndex];
      }
    } else {
      r.content.color = COLORS[colorIndex++ % COLORS.length];
    }
    map[r.content.tag] = r.content.color;
    return [r];
  });
  return [map, ranges, colorIndex] as const;
}

export const useColors = (markwhen: Mw, imports: Imports) => {
  const map = computed(() => {
    let colorIndex = 0;
    const colorMap = {} as ColorMap;
    for (const [path, timeline] of [
      ["default", markwhen.markwhen.value],
      ...imports.enabledAndLoadedImports.value.map(([p, t]) => [
        p,
        t,
      ]),
    ] as [string, Timeline][]) {
      const [map, ranges, index] = colorMapAndRangesFromMarkwhen(
        timeline,
        colorIndex
      );
      colorMap[path] = map;
      colorIndex = index;
    }
    return colorMap;
  });
  return map;
};
