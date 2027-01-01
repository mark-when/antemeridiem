import type { ColorScheme, MwTokenName, ViewThemePayload } from "./tokens";

export const appearanceModes = ["System", "Light", "Dark"] as const;
export type AppearanceMode = (typeof appearanceModes)[number];

export type ThemeVariantKey = "light" | "dark";

export interface ThemeVariantDefinition {
  isDark: boolean;
  tokens: Record<string, string>;
  tagPalette?: string[];
}

export interface ThemeDefinition {
  $schema?: string;
  schemaVersion: 1;
  id: string;
  name: string;
  author?: string;
  description?: string;
  /** Optional host-only CSS for built-in themes (applied via `<style data-mw-theme-css>`, bypassed by safe-theme mode). */
  css?: string;
  variants: Partial<Record<ThemeVariantKey, ThemeVariantDefinition>>;
}

export interface ExtensionThemeContribution {
  id: string;
  label?: string;
  appearance?: "light" | "dark" | "both";
  path: string;
  cssPath?: string;
}

export interface ThemeExtensionManifest {
  id: string;
  name: string;
  version: string;
  apiVersion: string;
  description?: string;
  author?: string;
  contributions: {
    themes: ExtensionThemeContribution[];
  };
}

export interface ResolvedTheme {
  id: string;
  name: string;
  variant: ThemeVariantKey;
  isDark: boolean;
  colorScheme: ColorScheme;
  tokens: Record<MwTokenName, string>;
  customTokens: Record<string, string>;
  tagPalette?: readonly string[];
  warnings: string[];
}

export interface ThemeSnippet {
  id: string;
  name: string;
  enabled: boolean;
  css: string;
  source: "desktop-folder" | "web-storage";
}

export interface ThemeParseResult<T> {
  ok: true;
  value: T;
  warnings: string[];
}

export interface ThemeParseError {
  ok: false;
  errors: string[];
  warnings: string[];
}

export type ParseOutcome<T> = ThemeParseResult<T> | ThemeParseError;

export type { ColorScheme, MwTokenName, ViewThemePayload };
