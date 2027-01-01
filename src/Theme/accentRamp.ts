import type { MwTokenName } from "./tokens";

export type AccentRampTokens = Pick<
  Record<MwTokenName, string>,
  | "accent"
  | "accent-hover"
  | "accent-subtle"
  | "accent-muted"
  | "accent-border"
  | "accent-50"
  | "accent-100"
  | "accent-200"
  | "accent-300"
  | "accent-400"
  | "accent-500"
  | "accent-600"
  | "accent-700"
  | "accent-800"
  | "accent-900"
  | "accent-950"
  | "text-on-accent"
>;

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface Hsl {
  h: number;
  s: number;
  l: number;
}

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export const parseHexColor = (hex: string): Rgb | null => {
  const trimmed = hex.trim();
  if (!HEX_COLOR_RE.test(trimmed)) {
    return null;
  }
  const raw = trimmed.slice(1);
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  const num = Number.parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
};

const toHex = ({ r, g, b }: Rgb): string =>
  `#${[r, g, b]
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;

const rgbToHsl = ({ r, g, b }: Rgb): Hsl => {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  if (d === 0) {
    return { h: 0, s: 0, l };
  }

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  h /= 6;
  return { h, s, l };
};

const hslToRgb = ({ h, s, l }: Hsl): Rgb => {
  if (s === 0) {
    const v = l * 255;
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return {
    r: hue2rgb(h + 1 / 3) * 255,
    g: hue2rgb(h) * 255,
    b: hue2rgb(h - 1 / 3) * 255,
  };
};

const relativeLuminance = ({ r, g, b }: Rgb): number => {
  const linear = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};

/**
 * Picks `#ffffff` or `#18181b` based on WCAG 2.1 contrast ratio against `bgHex`.
 */
export const pickContrastingTextColor = (bgHex: string): string => {
  const rgb = parseHexColor(bgHex);
  if (!rgb) {
    return "#ffffff";
  }
  const bgLum = relativeLuminance(rgb);
  const whiteContrast = 1.05 / (bgLum + 0.05);
  const darkLum = relativeLuminance({ r: 24, g: 24, b: 27 });
  const darkContrast = (bgLum + 0.05) / (darkLum + 0.05);
  return whiteContrast >= darkContrast ? "#ffffff" : "#18181b";
};

const RAMP_LIGHTNESS: Record<
  | "50"
  | "100"
  | "200"
  | "300"
  | "400"
  | "500"
  | "600"
  | "700"
  | "800"
  | "900"
  | "950",
  number
> = {
  "50": 0.96,
  "100": 0.91,
  "200": 0.83,
  "300": 0.72,
  "400": 0.58,
  "500": 0.46,
  "600": 0.37,
  "700": 0.29,
  "800": 0.23,
  "900": 0.18,
  "950": 0.1,
};

/**
 * Generates a full 50..950 accent scale and semantic accent tokens from a seed hex color.
 * Returns `null` if `seedHex` is not a valid 3- or 6-digit hex color.
 */
export const generateAccentRamp = (
  seedHex: string,
  isDark: boolean
): AccentRampTokens | null => {
  const rgb = parseHexColor(seedHex);
  if (!rgb) {
    return null;
  }
  const hsl = rgbToHsl(rgb);
  const shade = (key: keyof typeof RAMP_LIGHTNESS) => {
    const targetL = RAMP_LIGHTNESS[key];
    // Slightly ease saturation at extreme light/dark ends so tints stay clean.
    const satScale =
      targetL > 0.85 || targetL < 0.15 ? 0.78 : targetL > 0.7 ? 0.9 : 1;
    return toHex(
      hslToRgb({
        h: hsl.h,
        s: Math.min(1, hsl.s * satScale),
        l: targetL,
      })
    );
  };

  const a50 = shade("50");
  const a100 = shade("100");
  const a200 = shade("200");
  const a300 = shade("300");
  const a400 = shade("400");
  const a500 = shade("500");
  const a600 = shade("600");
  const a700 = shade("700");
  const a800 = shade("800");
  const a900 = shade("900");
  const a950 = shade("950");

  const primary = toHex(rgb);
  const hover = isDark
    ? toHex(hslToRgb({ h: hsl.h, s: hsl.s, l: Math.min(0.85, hsl.l + 0.08) }))
    : toHex(hslToRgb({ h: hsl.h, s: hsl.s, l: Math.max(0.15, hsl.l - 0.08) }));

  return {
    accent: primary,
    "accent-hover": hover,
    "accent-subtle": isDark ? a900 : a100,
    "accent-muted": isDark ? a800 : a200,
    "accent-border": isDark ? a600 : a300,
    "accent-50": a50,
    "accent-100": a100,
    "accent-200": a200,
    "accent-300": a300,
    "accent-400": a400,
    "accent-500": a500,
    "accent-600": a600,
    "accent-700": a700,
    "accent-800": a800,
    "accent-900": a900,
    "accent-950": a950,
    "text-on-accent": pickContrastingTextColor(primary),
  };
};
