import {
  COLORS,
  HUMAN_COLORS,
  RangeType,
  hexToRgb,
  type Timeline,
} from "@markwhen/parser";
import { defaultSourceName } from "./transform";

export type ColorMap = Record<string, Record<string, string>>;

const RGB_TRIPLE_RE = /^\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*$/;
const RGB_FUNC_RE =
  /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i;

const normalizePaletteColor = (entry: string): string | undefined => {
  const trimmed = entry.trim();
  if (!trimmed) {
    return undefined;
  }
  const tripleMatch = RGB_TRIPLE_RE.exec(trimmed);
  if (tripleMatch) {
    return `${tripleMatch[1]}, ${tripleMatch[2]}, ${tripleMatch[3]}`;
  }
  const rgbFuncMatch = RGB_FUNC_RE.exec(trimmed);
  if (rgbFuncMatch) {
    return `${rgbFuncMatch[1]}, ${rgbFuncMatch[2]}, ${rgbFuncMatch[3]}`;
  }
  const humanIndex = HUMAN_COLORS.indexOf(trimmed.toLowerCase());
  if (humanIndex !== -1) {
    return COLORS[humanIndex];
  }
  if (trimmed.startsWith("#")) {
    return hexToRgb(trimmed);
  }
  return undefined;
};

const resolvePalette = (palette?: readonly string[]): readonly string[] => {
  if (!palette || palette.length === 0) {
    return COLORS;
  }
  const normalized = palette
    .map((entry) =>
      typeof entry === "string" ? normalizePaletteColor(entry) : undefined,
    )
    .filter((value): value is string => Boolean(value));
  return normalized.length > 0 ? normalized : COLORS;
};

export function colorMapAndRangesFromMarkwhen(
  timeline: Timeline,
  colorIndex = 0,
  palette?: readonly string[],
) {
  const activePalette = resolvePalette(palette);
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
          r.content.color = activePalette[colorIndex++ % activePalette.length];
        }
      } else {
        r.content.color = COLORS[humanColorIndex];
      }
    } else {
      r.content.color = activePalette[colorIndex++ % activePalette.length];
    }
    map[tag] = r.content.color;
    return [r];
  });
  return [map, ranges, colorIndex] as const;
}

export function buildColorMap(
  timeline: Timeline,
  imports: [string, Timeline][] = [],
  palette?: readonly string[],
): ColorMap {
  let colorIndex = 0;
  const colorMap: ColorMap = {};
  for (const [path, tl] of [
    [defaultSourceName, timeline],
    ...imports,
  ] as [string, Timeline][]) {
    const [map, , index] = colorMapAndRangesFromMarkwhen(
      tl,
      colorIndex,
      palette,
    );
    colorMap[path] = map;
    colorIndex = index;
  }
  return colorMap;
}
