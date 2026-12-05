import { foldService } from "@codemirror/language";
import { type Foldable } from "@markwhen/parser";
import { markwhenField } from "./markwhenField";

export const useFoldingService = () => {
  const foldingService = foldService.of((state, lineStart, lineEnd) => {
    const { foldables } = state.field(markwhenField);
    const foldableAtIndex = foldables[lineStart] as Foldable;
    if (
      foldableAtIndex &&
      ["comment", "section", "header", "event"].includes(foldableAtIndex.type)
    ) {
      const from =
        foldableAtIndex.foldStartIndex || foldableAtIndex.startIndex!;
      const to = foldableAtIndex.endIndex;
      return {
        from,
        to,
      };
    }
    return null;
  });
  return foldingService;
};
