import type { FileType } from "@/Storage/Storager";

export const themeOptions = ["System", "Light", "Dark"] as const;
export type Theme = (typeof themeOptions)[number];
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

export type Settings = {
  version: number;
  theme: Theme;
  commands: Command[];
  snippets: Snippets;
  editorFontSize: number;
  keyboard: Keyboard;
};
