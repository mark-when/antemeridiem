import { StateField, type EditorState, type Range } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
} from "@codemirror/view";
import { isCursorInRange } from "./useInlineImagesExtension";
import { addHttpIfNeeded } from "@/utilities/html";
import {
  createWikiLinkClickHandler,
  LinkIconWidget,
  wikiMetaFromTarget,
} from "./linkShared";

export function useLinksExtension() {
  const wikiLinkRegex = /\[\[(?<inner>[^\]]+)\]\]/g;

  const getLinkDecorations = (state: EditorState) => {
    const widgets: Range<Decoration>[] = [];
    const hideWidgets: Range<Decoration>[] = [];
    const textWidgets: Range<Decoration>[] = [];
    const linkRegex =
      /(?<preceding>^|\s)\[(?<title>[^\]]*)\]\((?<url>\S+\.\S+)\)/g;
    const rawLinkRegex =
      /(?<url>(?:https?:\/\/|www\.)[^\s<>()]+(?:\.[^\s<>()]+)+)/g;
    const imageRegex = /!\[[^\]]*\]\((?<url>[^)]+)\)/g;
    const str = state.sliceDoc();
    const linkRanges: { from: number; to: number }[] = [];
    const imageRanges: { from: number; to: number }[] = [];
    let m: RegExpMatchArray | null;
    while ((m = linkRegex.exec(str)) !== null) {
      // This is necessary to avoid infinite loops with zero-width matches
      if (m.index === linkRegex.lastIndex) {
        linkRegex.lastIndex++;
      }
      const preceding = m.groups?.preceding ?? "";
      const rawTitle = m.groups?.title ?? "";
      const rawUrl = m.groups?.url ?? "";
      let url = rawUrl;
      if (url && url.indexOf("://") === -1) {
        url = decodeURI(url);
      }
      const from = m.index! + preceding.length;
      const titleStart = from + 1;
      const titleEnd = titleStart + rawTitle.length;
      const closeBracket = titleEnd;
      const openParen = closeBracket + 1;
      const closeParen = openParen + 1 + rawUrl.length;
      const linkEnd = closeParen + 1;
      linkRanges.push({ from, to: linkEnd });

      if (rawTitle.length > 0) {
        if (isCursorInRange(state, [from, linkEnd])) {
          textWidgets.push(
            Decoration.mark({ class: "cm-link-text" }).range(
              openParen + 1,
              linkEnd - 1,
            ),
          );
        } else {
          textWidgets.push(
            Decoration.mark({ class: "cm-link-text" }).range(
              titleStart,
              titleEnd,
            ),
          );
        }
      }

      if (!isCursorInRange(state, [from, linkEnd])) {
        hideWidgets.push(
          Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
            from,
            from + 1,
          ),
        );
        if (rawUrl.length > 0) {
          hideWidgets.push(
            Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
              openParen + 1,
              closeParen,
            ),
          );
        }
        hideWidgets.push(
          Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
            closeBracket,
            closeBracket + 1,
          ),
        );
        hideWidgets.push(
          Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
            openParen,
            openParen + 1,
          ),
        );
        hideWidgets.push(
          Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
            closeParen,
            closeParen + 1,
          ),
        );
      }
      widgets.push(
        Decoration.widget({
          widget: new LinkIconWidget(url),
          side: 1,
        }).range(linkEnd),
      );
    }

    while ((m = wikiLinkRegex.exec(str)) !== null) {
      if (m.index === wikiLinkRegex.lastIndex) {
        wikiLinkRegex.lastIndex++;
      }
      const inner = m.groups?.inner ?? "";
      if (!inner) continue;
      const from = m.index!;
      const to = from + m[0].length;
      const linkStart = from;
      const linkEnd = to;
      const innerStart = from + 2;
      const pipeIndex = inner.indexOf("|");
      const targetPart = pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner;
      const labelPart = pipeIndex >= 0 ? inner.slice(pipeIndex + 1) : "";
      const targetStart = innerStart;
      const targetEnd = targetStart + targetPart.length;
      const labelStart =
        pipeIndex >= 0 ? innerStart + pipeIndex + 1 : undefined;
      const labelEnd =
        labelStart !== undefined ? labelStart + labelPart.length : undefined;

      linkRanges.push({ from: linkStart, to: linkEnd });

      const isEditing = isCursorInRange(state, [linkStart, linkEnd]);
      if (labelPart.length > 0) {
        if (isEditing) {
          textWidgets.push(
            Decoration.mark({ class: "cm-link-text" }).range(
              targetStart,
              targetEnd,
            ),
          );
        } else if (labelStart !== undefined && labelEnd !== undefined) {
          textWidgets.push(
            Decoration.mark({ class: "cm-link-text" }).range(
              labelStart,
              labelEnd,
            ),
          );
        }
      } else if (targetPart.length > 0) {
        textWidgets.push(
          Decoration.mark({ class: "cm-link-text" }).range(
            targetStart,
            targetEnd,
          ),
        );
      }

      if (!isEditing) {
        hideWidgets.push(
          Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
            linkStart,
            linkStart + 2,
          ),
        );
        hideWidgets.push(
          Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
            linkEnd - 2,
            linkEnd,
          ),
        );
        if (pipeIndex >= 0) {
          hideWidgets.push(
            Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
              targetStart,
              targetEnd,
            ),
          );
          hideWidgets.push(
            Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
              innerStart + pipeIndex,
              innerStart + pipeIndex + 1,
            ),
          );
        }
      }

      const { href, wikiKind, wikiTarget } = wikiMetaFromTarget(targetPart);
      widgets.push(
        Decoration.widget({
          widget: new LinkIconWidget(href, wikiKind, wikiTarget),
          side: 1,
        }).range(linkEnd),
      );
    }

    while ((m = imageRegex.exec(str)) !== null) {
      if (m.index === imageRegex.lastIndex) {
        imageRegex.lastIndex++;
      }
      const from = m.index!;
      const to = from + m[0].length;
      imageRanges.push({ from, to });
    }

    const overlaps = (from: number, to: number) =>
      linkRanges.some((range) => from < range.to && range.from < to);

    while ((m = rawLinkRegex.exec(str)) !== null) {
      if (m.index === rawLinkRegex.lastIndex) {
        rawLinkRegex.lastIndex++;
      }
      const rawUrl = m.groups?.url ?? "";
      if (!rawUrl) continue;
      const trailingMatch = /[),.;!?:]+$/.exec(rawUrl);
      const trim = trailingMatch ? trailingMatch[0].length : 0;
      const from = m.index!;
      const to = from + rawUrl.length - trim;
      if (from >= to || overlaps(from, to)) continue;
      const imageRange = imageRanges.find(
        (range) => from < range.to && range.from < to,
      );
      if (imageRange && !isCursorInRange(state, [imageRange.from, imageRange.to])) {
        continue;
      }
      const href = addHttpIfNeeded(rawUrl.slice(0, rawUrl.length - trim));

      if (!imageRange) {
        textWidgets.push(
          Decoration.mark({ class: "cm-link-text" }).range(from, to),
        );
      }
      widgets.push(
        Decoration.widget({
          widget: new LinkIconWidget(href),
          side: 1,
        }).range(to),
      );
    }
    return { widgets, hideWidgets, textWidgets };
  };

  const linkField = StateField.define<DecorationSet>({
    create(state) {
      const { widgets, hideWidgets, textWidgets } = getLinkDecorations(state);
      return Decoration.set(widgets.concat(hideWidgets, textWidgets), true);
    },
    update(value, transaction) {
      const { widgets, hideWidgets, textWidgets } = getLinkDecorations(
        transaction.state,
      );
      return Decoration.set(widgets.concat(hideWidgets, textWidgets), true);
    },
    provide: (f) => EditorView.decorations.from(f),
  });

  return [linkField, createWikiLinkClickHandler()];
}
