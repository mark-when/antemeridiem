import { generateAccentRamp } from "./accentRamp";
import { DEFAULT_DARK_TOKENS, DEFAULT_LIGHT_TOKENS } from "./defaultTheme";
import {
  isKnownMwToken,
  isLayoutToken,
  isSafeCssTokenValue,
  LAYOUT_LENGTH,
  MW_REQUIRED_CORE_TOKENS,
  MW_TOKEN_NAMES,
  normalizeTokenName,
  type MwTokenName,
  type ViewThemePayload,
} from "./tokens";
import type {
  ExtensionThemeContribution,
  ParseOutcome,
  ResolvedTheme,
  ThemeDefinition,
  ThemeExtensionManifest,
  ThemeVariantDefinition,
  ThemeVariantKey,
} from "./theme.types";

const THEME_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/i;
const RELATIVE_SAFE_PATH_RE = /^(?:\.\/)?(?:[a-zA-Z0-9._-]+\/)*[a-zA-Z0-9._-]+$/;

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isSafeRelativePath = (value: string): boolean => {
  if (!RELATIVE_SAFE_PATH_RE.test(value)) {
    return false;
  }
  const segments = value.split("/");
  return !segments.some((segment) => segment === "..");
};

const parseVariant = (
  variantKey: ThemeVariantKey,
  raw: unknown,
  warnings: string[],
  errors: string[]
): ThemeVariantDefinition | null => {
  if (!isPlainObject(raw)) {
    errors.push(`variants.${variantKey} must be an object.`);
    return null;
  }
  if (typeof raw.isDark !== "boolean") {
    errors.push(`variants.${variantKey}.isDark must be a boolean.`);
    return null;
  }
  if (!isPlainObject(raw.tokens)) {
    errors.push(`variants.${variantKey}.tokens must be an object.`);
    return null;
  }

  const tokens: Record<string, string> = {};
  for (const [rawKey, rawVal] of Object.entries(raw.tokens)) {
    const normalized = normalizeTokenName(rawKey);
    if (!normalized) {
      warnings.push(
        `variants.${variantKey}.tokens.${rawKey}: invalid token name, ignored.`
      );
      continue;
    }
    if (typeof rawVal !== "string" || !isSafeCssTokenValue(rawVal)) {
      warnings.push(
        `variants.${variantKey}.tokens.${rawKey}: unsafe or non-string CSS value, ignored.`
      );
      continue;
    }
    if (isLayoutToken(normalized) && !LAYOUT_LENGTH.test(rawVal.trim())) {
      warnings.push(
        `variants.${variantKey}.tokens.${rawKey}: expected a nonnegative px or rem length, ignored.`
      );
      continue;
    }
    if (!isKnownMwToken(normalized)) {
      warnings.push(
        `variants.${variantKey}.tokens.${normalized}: unknown token retained as custom --mw-* property.`
      );
    }
    tokens[normalized] = rawVal.trim();
  }

  for (const required of MW_REQUIRED_CORE_TOKENS) {
    if (!tokens[required]) {
      warnings.push(
        `variants.${variantKey}.tokens.${required}: missing required core token; falling back to Default.`
      );
    }
  }

  let tagPalette: string[] | undefined;
  if (raw.tagPalette !== undefined) {
    if (!Array.isArray(raw.tagPalette)) {
      warnings.push(
        `variants.${variantKey}.tagPalette must be an array of CSS color strings; ignored.`
      );
    } else {
      const validPalette: string[] = [];
      for (const entry of raw.tagPalette) {
        if (typeof entry === "string" && isSafeCssTokenValue(entry)) {
          validPalette.push(entry.trim());
        } else {
          warnings.push(
            `variants.${variantKey}.tagPalette contains an invalid color entry; skipped.`
          );
        }
      }
      if (validPalette.length > 0) {
        tagPalette = validPalette;
      }
    }
  }

  return {
    isDark: raw.isDark,
    tokens,
    ...(tagPalette ? { tagPalette } : {}),
  };
};

/**
 * Parses and validates a standalone `theme.json` document.
 * Structural errors return `{ ok: false, errors, warnings }`.
 * Unsafe or unknown tokens are dropped/warned cleanly so partial themes degrade safely.
 */
export const parseThemeDefinition = (
  raw: unknown
): ParseOutcome<ThemeDefinition> => {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: ["Theme document must be a JSON object."],
      warnings,
    };
  }

  if (raw.schemaVersion !== 1) {
    errors.push("schemaVersion must be 1.");
  }

  if (typeof raw.id !== "string" || !THEME_ID_RE.test(raw.id.trim())) {
    errors.push(
      "id must be a non-empty identifier (letters, digits, '.', '_', '-')."
    );
  }

  if (typeof raw.name !== "string" || raw.name.trim().length === 0) {
    errors.push("name must be a non-empty string.");
  }

  if (!isPlainObject(raw.variants)) {
    errors.push("variants must be an object with at least light or dark.");
    return { ok: false, errors, warnings };
  }

  const variants: ThemeDefinition["variants"] = {};
  if (raw.variants.light !== undefined) {
    const parsedLight = parseVariant("light", raw.variants.light, warnings, errors);
    if (parsedLight) {
      variants.light = parsedLight;
    }
  }
  if (raw.variants.dark !== undefined) {
    const parsedDark = parseVariant("dark", raw.variants.dark, warnings, errors);
    if (parsedDark) {
      variants.dark = parsedDark;
    }
  }

  if (!variants.light && !variants.dark) {
    errors.push("Theme must define at least one valid variant (light or dark).");
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  return {
    ok: true,
    value: {
      ...(typeof raw.$schema === "string" ? { $schema: raw.$schema } : {}),
      schemaVersion: 1,
      id: (raw.id as string).trim(),
      name: (raw.name as string).trim(),
      ...(typeof raw.author === "string" ? { author: raw.author.trim() } : {}),
      ...(typeof raw.description === "string"
        ? { description: raw.description.trim() }
        : {}),
      variants,
    },
    warnings,
  };
};

/**
 * Validates a Phase 3 extension `manifest.json` declaring `contributions.themes`.
 * Rejects path traversal in `path` and `cssPath`.
 */
export const parseThemeExtensionManifest = (
  raw: unknown
): ParseOutcome<ThemeExtensionManifest> => {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: ["Manifest must be a JSON object."],
      warnings,
    };
  }

  if (typeof raw.id !== "string" || !THEME_ID_RE.test(raw.id.trim())) {
    errors.push("manifest.id must be a valid identifier.");
  }
  if (typeof raw.name !== "string" || !raw.name.trim()) {
    errors.push("manifest.name must be a non-empty string.");
  }
  if (typeof raw.version !== "string" || !raw.version.trim()) {
    errors.push("manifest.version must be a non-empty string.");
  }
  if (typeof raw.apiVersion !== "string" || !raw.apiVersion.trim()) {
    errors.push("manifest.apiVersion must be a non-empty string.");
  }

  if (!isPlainObject(raw.contributions) || !Array.isArray(raw.contributions.themes)) {
    errors.push("manifest.contributions.themes must be an array.");
    return { ok: false, errors, warnings };
  }

  const themes: ExtensionThemeContribution[] = [];
  raw.contributions.themes.forEach((entry, idx) => {
    if (!isPlainObject(entry)) {
      errors.push(`contributions.themes[${idx}] must be an object.`);
      return;
    }
    if (typeof entry.id !== "string" || !THEME_ID_RE.test(entry.id.trim())) {
      errors.push(`contributions.themes[${idx}].id must be a valid identifier.`);
      return;
    }
    if (typeof entry.path !== "string" || !isSafeRelativePath(entry.path.trim())) {
      errors.push(
        `contributions.themes[${idx}].path must be a safe relative path without '..'.`
      );
      return;
    }
    if (
      entry.cssPath !== undefined &&
      (typeof entry.cssPath !== "string" ||
        !isSafeRelativePath(entry.cssPath.trim()))
    ) {
      errors.push(
        `contributions.themes[${idx}].cssPath must be a safe relative path without '..'.`
      );
      return;
    }
    const appearance = entry.appearance;
    if (
      appearance !== undefined &&
      appearance !== "light" &&
      appearance !== "dark" &&
      appearance !== "both"
    ) {
      warnings.push(
        `contributions.themes[${idx}].appearance is invalid; ignoring.`
      );
    }

    themes.push({
      id: entry.id.trim(),
      ...(typeof entry.label === "string" && entry.label.trim()
        ? { label: entry.label.trim() }
        : {}),
      ...(appearance === "light" || appearance === "dark" || appearance === "both"
        ? { appearance }
        : {}),
      path: entry.path.trim(),
      ...(typeof entry.cssPath === "string"
        ? { cssPath: entry.cssPath.trim() }
        : {}),
    });
  });

  if (themes.length === 0 && errors.length === 0) {
    errors.push("manifest.contributions.themes must declare at least one theme.");
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  return {
    ok: true,
    value: {
      id: (raw.id as string).trim(),
      name: (raw.name as string).trim(),
      version: (raw.version as string).trim(),
      apiVersion: (raw.apiVersion as string).trim(),
      ...(typeof raw.description === "string"
        ? { description: raw.description.trim() }
        : {}),
      ...(typeof raw.author === "string" ? { author: raw.author.trim() } : {}),
      contributions: { themes },
    },
    warnings,
  };
};

export interface ResolveThemeOptions {
  /** Optional user hex accent color override (Obsidian-style accent picker). */
  accentOverride?: string | null;
}

/**
 * Resolves a ThemeDefinition + requested variant (`"light"` or `"dark"`) into a
 * complete `--mw-*` token table, deriving secondary chrome/editor/view defaults
 * from the theme's core tokens and applying any valid accent override.
 */
export const resolveThemeVariant = (
  theme: ThemeDefinition,
  preferredVariant: ThemeVariantKey,
  options?: ResolveThemeOptions
): ResolvedTheme => {
  const warnings: string[] = [];
  const chosenVariantKey: ThemeVariantKey = theme.variants[preferredVariant]
    ? preferredVariant
    : theme.variants.light
      ? "light"
      : "dark";
  const variant = theme.variants[chosenVariantKey];
  const isDark = variant ? variant.isDark : preferredVariant === "dark";
  const baseDefaults = isDark ? DEFAULT_DARK_TOKENS : DEFAULT_LIGHT_TOKENS;

  const tokens: Record<MwTokenName, string> = { ...baseDefaults };
  const customTokens: Record<string, string> = {};
  const provided = variant?.tokens ?? {};

  // 1. If the theme specifies a hex `accent`, pre-fill derived accent scale tokens
  //    before applying explicit overrides so themes can specify just `accent` OR
  //    hand-tune individual `accent-*` shades.
  if (typeof provided.accent === "string") {
    const derivedAccent = generateAccentRamp(provided.accent, isDark);
    if (derivedAccent) {
      Object.assign(tokens, derivedAccent);
      tokens["ring-focus"] = derivedAccent.accent;
    }
  }

  // 2. Derive surface-coupled defaults from the theme's core surface/text/border
  //    tokens when the theme doesn't explicitly override the downstream token.
  const coreDerived: Partial<Record<MwTokenName, string>> = {};
  if (provided["bg-primary"]) {
    coreDerived["tab-active-bg"] = provided["bg-primary"];
    coreDerived["toolbar-bg"] = provided["bg-primary"];
    coreDerived["editor-bg"] = provided["bg-primary"];
    coreDerived["editor-gutter-bg"] = provided["bg-primary"];
    coreDerived["timeline-bg"] = provided["bg-primary"];
    coreDerived["calendar-bg"] = provided["bg-primary"];
    coreDerived["resume-bg"] = provided["bg-primary"];
  }
  if (provided["bg-secondary"]) {
    coreDerived["sidebar-bg"] = provided["bg-secondary"];
    coreDerived["tab-bg"] = provided["bg-secondary"];
    coreDerived["timeline-header-bg"] = provided["bg-secondary"];
    coreDerived["calendar-header-bg"] = provided["bg-secondary"];
  }
  if (provided["bg-elevated"]) {
    coreDerived["dialog-bg"] = provided["bg-elevated"];
    coreDerived["editor-tooltip-bg"] = provided["bg-elevated"];
    coreDerived["resume-surface"] = provided["bg-elevated"];
  }
  if (provided["border-default"]) {
    coreDerived["editor-tooltip-border"] = provided["border-default"];
    coreDerived["timeline-marker-stroke"] = provided["border-default"];
    coreDerived["calendar-grid-border"] = provided["border-default"];
    coreDerived["resume-border"] = provided["border-default"];
  }
  if (provided["text-primary"]) {
    coreDerived["editor-fg"] = provided["text-primary"];
    coreDerived["editor-cursor"] = provided["text-primary"];
    coreDerived["syntax-heading"] = provided["text-primary"];
    coreDerived["timeline-group-text"] = provided["text-primary"];
    coreDerived["timeline-event-title"] = provided["text-primary"];
    coreDerived["calendar-event-text"] = provided["text-primary"];
    coreDerived["resume-heading"] = provided["text-primary"];
  }
  if (provided["text-muted"]) {
    coreDerived["editor-gutter-fg"] = provided["text-muted"];
    coreDerived["editor-tooltip-fg"] = provided["text-muted"];
    coreDerived["syntax-comment"] = provided["text-muted"];
    coreDerived["syntax-muted"] = provided["text-muted"];
    coreDerived["timeline-event-date"] = provided["text-muted"];
  }

  Object.assign(tokens, coreDerived);

  // 3. Apply explicit theme tokens (validated for safety).
  for (const [rawKey, rawValue] of Object.entries(provided)) {
    const key = normalizeTokenName(rawKey);
    if (
      !key ||
      !isSafeCssTokenValue(rawValue) ||
      (isLayoutToken(key) && !LAYOUT_LENGTH.test(rawValue.trim()))
    ) {
      warnings.push(`Ignored invalid token "${rawKey}" during resolution.`);
      continue;
    }
    if (isKnownMwToken(key)) {
      // Unitless zero is valid alone, but cannot be added to a CSS length in calc().
      const value = rawValue.trim();
      tokens[key] = isLayoutToken(key) && value === "0" ? "0px" : value;
    } else {
      customTokens[key] = rawValue.trim();
    }
  }

  // 4. Apply user Accent Color override last so it takes effect over any theme.
  if (options?.accentOverride) {
    const overrideRamp = generateAccentRamp(options.accentOverride, isDark);
    if (overrideRamp) {
      Object.assign(tokens, overrideRamp);
      tokens["ring-focus"] = overrideRamp.accent;
    } else {
      warnings.push(
        `Invalid accentOverride "${options.accentOverride}"; expected #RGB or #RRGGBB.`
      );
    }
  }

  return {
    id: theme.id,
    name: theme.name,
    variant: chosenVariantKey,
    isDark,
    colorScheme: isDark ? "dark" : "light",
    tokens,
    customTokens,
    ...(variant?.tagPalette ? { tagPalette: variant.tagPalette } : {}),
    warnings,
  };
};

export const toViewThemePayload = (resolved: ResolvedTheme): ViewThemePayload => ({
  id: `${resolved.id}:${resolved.variant}`,
  isDark: resolved.isDark,
  colorScheme: resolved.colorScheme,
  tokens: {
    ...resolved.tokens,
    ...resolved.customTokens,
  },
});

/**
 * JSON Schema (Draft 2020-12) for standalone `theme.json` files—usable by
 * editors, docs, validation tools, and AI theme generators.
 */
export const THEME_JSON_SCHEMA_V1 = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://meridiem.markwhen.com/schemas/theme-v1.json",
  title: "Meridiem Theme Definition",
  type: "object",
  required: ["schemaVersion", "id", "name", "variants"],
  additionalProperties: false,
  properties: {
    $schema: { type: "string" },
    schemaVersion: { const: 1 },
    id: { type: "string", pattern: "^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$" },
    name: { type: "string", minLength: 1 },
    author: { type: "string" },
    description: { type: "string" },
    variants: {
      type: "object",
      minProperties: 1,
      additionalProperties: false,
      properties: {
        light: { $ref: "#/$defs/variant" },
        dark: { $ref: "#/$defs/variant" },
      },
    },
  },
  $defs: {
    variant: {
      type: "object",
      required: ["isDark", "tokens"],
      additionalProperties: false,
      properties: {
        isDark: { type: "boolean" },
        tagPalette: {
          type: "array",
          items: { type: "string", minLength: 1 },
        },
        tokens: {
          type: "object",
          properties: Object.fromEntries(
            MW_TOKEN_NAMES.map((name) => [
              name,
              isLayoutToken(name)
                ? { type: "string", pattern: LAYOUT_LENGTH.source }
                : { type: "string", minLength: 1 },
            ])
          ),
          additionalProperties: { type: "string", minLength: 1 },
        },
      },
    },
  },
} as const;
