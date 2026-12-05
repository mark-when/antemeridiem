import type {
  EditorSelection,
  SelectionRange,
  TransactionSpec,
} from "@codemirror/state";
import type { ParseResult } from "@markwhen/parser";

export interface Command {
  scriptText: string;
  context: CommandContext;
}

export interface CommandContext {
  text: string;
  markwhen: ParseResult;
  editor: {
    selections: EditorSelection;
  };
}
export type CommunityCommand = {
  name: string;
  author: string;
  script: string;
  version: string;
  description: string;
};
export type CommandReturn = string | TransactionSpec | undefined;
