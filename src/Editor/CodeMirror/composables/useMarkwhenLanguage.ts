import type { CommentTokens } from "@codemirror/commands";
import { EditorState, StateField } from "@codemirror/state";
const comment: CommentTokens = {
  line: "//",
};

type LanguageFacet = (
  state: EditorState,
  pos: number,
  side: -1 | 0 | 1
) => readonly { [name: string]: any }[];

export const useMarkwhenLanuage = () => {
  const comments = () => [{ commentTokens: comment }];
  const mw = StateField.define<LanguageFacet>({
    create(state) {
      return comments;
    },
    update(value, transaction) {
      return comments;
    },
  });

  const commentExtension = EditorState.languageData.from(mw);

  return { mw, commentExtension };
};
