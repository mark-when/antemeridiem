import type { FileType } from "@/Storage/Storager";
import {
  appearanceModes,
  type AppearanceMode,
  type ThemeDefinition,
} from "@/Theme/theme.types";

export const themeOptions = appearanceModes;
export type Theme = AppearanceMode;
export type { AppearanceMode };

export type Keyboard = {
  defaultKeymap: "default" | "vscode" | "emacs" | "vim";
};
export type Snippets = {
  [prefix: string]: string;
};
export type Command = [];

export type EditorAppearanceEntry = {
  font: string;
  fontSize: number;
};

export type EditorAppearance = {
  defaults: EditorAppearanceEntry;
  byFileType: Partial<Record<FileType, Partial<EditorAppearanceEntry>>>;
};

export type StoredWebCssSnippet = {
  id: string;
  name: string;
  css: string;
};

export type Settings = {
  version: number;
  theme: Theme;
  appearanceMode?: AppearanceMode;
  lightThemeId?: string;
  darkThemeId?: string;
  accentOverride?: string | null;
  customThemes?: ThemeDefinition[];
  cssSnippets?: StoredWebCssSnippet[];
  enabledSnippetIds?: Record<string, boolean>;
  commands: Command[];
  snippets: Snippets;
  editorFontSize: number;
  keyboard: Keyboard;
};
