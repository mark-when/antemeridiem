import {
  COLORS,
  HUMAN_COLORS,
  RangeType,
  hexToRgb,
  type Timeline,
} from "@markwhen/parser";
import { defaultSourceName } from "./transform";

export type ColorMap = Record<string, Record<string, string>>;

export function colorMapAndRangesFromMarkwhen(
  timeline: Timeline,
  colorIndex = 0
) {
  const map: Record<string, string> = {};
  const ranges = (timeline?.ranges ?? []).flatMap((r) => {
    if (r.type !== RangeType.Tag) {
      return [];
    }
    const tag = r.content?.tag;
    if (!tag) {
      return [];
    }
    if (map[tag]) {
      r.content.color = map[tag];
      return [r];
    }
    const headerDefinition = timeline.header?.[")" + tag];
    const tagColorDefinition: string | undefined =
      typeof headerDefinition === "string"
        ? headerDefinition
        : headerDefinition &&
            typeof headerDefinition === "object" &&
            typeof headerDefinition.color === "string"
          ? headerDefinition.color
          : undefined;

    if (tagColorDefinition) {
      const humanColorIndex = HUMAN_COLORS.indexOf(tagColorDefinition);
      if (humanColorIndex === -1) {
        const rgb = hexToRgb(tagColorDefinition.replace(")", ""));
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
    map[tag] = r.content.color;
    return [r];
  });
  return [map, ranges, colorIndex] as const;
}

export function buildColorMap(
  timeline: Timeline,
  imports: [string, Timeline][] = []
): ColorMap {
  let colorIndex = 0;
  const colorMap: ColorMap = {};
  for (const [path, tl] of [
    [defaultSourceName, timeline],
    ...imports,
  ] as [string, Timeline][]) {
    const [map, , index] = colorMapAndRangesFromMarkwhen(tl, colorIndex);
    colorMap[path] = map;
    colorIndex = index;
  }
  return colorMap;
}
