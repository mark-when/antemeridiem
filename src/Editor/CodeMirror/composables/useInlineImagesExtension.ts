import {
  StateField,
  EditorState,
  type Transaction,
  type Range,
} from "@codemirror/state";
import { Decoration, WidgetType, EditorView } from "@codemirror/view";
import { hoveringPathEffect, hoveringPathField } from "./hoveringPath";
import type { EventMap } from "@/Markwhen/eventMapStore";
import { equivalentPaths } from "@/Views/ViewOrchestrator/useStateSerializer";

class InlineImageWidget extends WidgetType {
  constructor(
    readonly imgs: { url: string; title: string }[] = [],
    readonly isHovering: boolean
  ) {
    super();
  }

  eq(other: InlineImageWidget) {
    return (
      JSON.stringify(other.imgs.map((i) => i.url)) ===
      JSON.stringify(this.imgs.map((i) => i.url))
    );
  }

  get estimatedHeight(): number {
    return 250;
  }

  toDOM() {
    const parent = document.createElement("div");
    parent.style.display = "flex";
    parent.style.gap = "0.5rem";
    parent.style.overflow = "scroll";
    parent.style.position = "relative";
    parent.style.zIndex = "300";
    parent.style.paddingTop = "4px";
    parent.style.paddingBottom = "4px";
    const inner = parent.appendChild(document.createElement("div"));
    inner.classList.add("cm-event-line", "absolute", "cursor-text");
    if (this.isHovering) {
      inner.classList.add("cm-event-hover-line");
    }
    inner.style.top = "0";
    inner.style.bottom = "0";
    inner.style.left = "calc(max(0px, (100% - 768px) / 2))";
    inner.style.right = "calc(max(0px, (100% - 768px) / 2) + 1rem)";
    inner.style.zIndex = "-1";
    for (let i = 0; i < this.imgs.length; i++) {
      const img = this.imgs[i];
      const imgElement = document.createElement("img");
      let { url, title } = img;
      imgElement.onload = () => {
        // console.log("Loaded", this.url, "with height", img.height);
        // if (img.height !== cachedImageHeight) {
        //   this.client.space.setCachedImageHeight(url, img.height);
        // }
      };
      if (url.startsWith("https://media.markwhen.com")) {
        imgElement.src = `https://i.markwhen.com?format=md&image=${url}`;
        imgElement.onerror = function () {
          this.src = url;
          this.onerror = () => {};
        };
      } else {
        imgElement.src = url;
      }
      imgElement.alt = title;
      imgElement.title = title;
      imgElement.style.display = "block";
      imgElement.style.borderRadius = "0.25rem";
      imgElement.style.height = "250px";

      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.style.flexShrink = `0`;
      if (i === 0) {
        link.className = "firstInlineImage";
      } else if (i === this.imgs.length - 1) {
        link.className = "lastInlineImage";
      }
      link.appendChild(imgElement);
      // if (cachedImageHeight > 0) {
      //   img.height = cachedImageHeight;
      // }
      parent.appendChild(link);
    }
    return parent;
  }
  ignoreEvent(event: Event): boolean {
    return false;
  }
}
export function checkRangeOverlap(
  range1: [number, number],
  range2: [number, number]
) {
  return range1[0] <= range2[1] && range2[0] <= range1[1];
}

export function isCursorInRange(state: EditorState, range: [number, number]) {
  return state.selection.ranges.some((selection) =>
    checkRangeOverlap(range, [selection.from, selection.to])
  );
}

type InlineImagesFieldValue = {
  imageWidgets: Range<Decoration>[];
  imageRanges: { from: number; to: number }[];
  hideWidgets: Range<Decoration>[];
};

export const useInlineImagesExtension = (eventMap: EventMap) => {
  const imageRegex = /!\[(?<title>[^\]]*)\]\((?<url>.+)\)/g;

  const getImageDecorations = (state: EditorState) => {
    const widgets: Range<Decoration>[] = [];
    const ranges: { from: number; to: number }[] = [];
    const lines = state.sliceDoc().split("\n");
    let length = 0;
    type ImgGroup = {
      range: { from: number; to: number };
      img: { url: string; title: string };
    };
    let group: ImgGroup[] = [];

    const hoveringEventPath = state.field(hoveringPathField);
    const isHovering = (line: number) => {
      const equivalent =
        (hoveringEventPath &&
          equivalentPaths(eventMap.value(line), hoveringEventPath)) ||
        false;
      return equivalent;
    };
    function pushGroup(group: ImgGroup[]) {
      ranges.push({
        from: group[0].range.from,
        to: group[group.length - 1].range.to,
      });
      widgets.push(
        Decoration.widget({
          widget: new InlineImageWidget(
            group.map((i) => i.img),
            isHovering(group[0].range.from)
          ),
          block: true,
        }).range(group[0].range.from)
      );
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let m: RegExpMatchArray | null;
      let matched = false;
      while ((m = imageRegex.exec(line)) !== null) {
        matched = true;
        // This is necessary to avoid infinite loops with zero-width matches
        if (m.index === imageRegex.lastIndex) {
          imageRegex.lastIndex++;
        }
        let url = m.groups?.url!;
        let title = m.groups?.title!;
        if (url && url.indexOf("://") === -1) {
          url = decodeURI(url);
        }
        const from = length + m.index!;
        const to = from + m[0].length;
        group.push({
          range: {
            from,
            to,
          },
          img: {
            url,
            title,
          },
        });
      }
      if (!matched) {
        if (group.length) {
          pushGroup(group);
        }
        group = [];
      }
      length += line.length + 1;
    }
    if (group.length) {
      pushGroup(group);
    }
    return { widgets, ranges };
  };

  const getHideDecorations = (
    state: EditorState,
    imageRanges: { from: number; to: number }[]
  ) => {
    const widgets = [];
    for (const range of imageRanges) {
      const { from, to } = range;
      if (!isCursorInRange(state, [from, to]) && from !== to) {
        widgets.push(
          Decoration.mark({ class: "inlineImageText" }).range(from, to)
        );
      }
    }
    return widgets;
  };

  const inlineImagesField = StateField.define<InlineImagesFieldValue>({
    create(state: EditorState) {
      const { widgets: imageWidgets, ranges: imageRanges } =
        getImageDecorations(state);
      const hide = getHideDecorations(state, imageRanges);
      return {
        imageWidgets,
        imageRanges,
        hideWidgets: hide,
      };
    },
    update(value: InlineImagesFieldValue, transaction: Transaction) {
      if (
        transaction.docChanged ||
        transaction.effects.some((e) => e.is(hoveringPathEffect))
      ) {
        const { widgets: imageWidgets, ranges: imageRanges } =
          getImageDecorations(transaction.state);
        const hide = getHideDecorations(transaction.state, imageRanges);
        return {
          imageWidgets,
          imageRanges,
          hideWidgets: hide,
        };
      }
      const mapPos = (v: { from: number; to: number }) => ({
        from: transaction.changes.mapPos(v.from),
        to: transaction.changes.mapPos(v.to),
      });
      const imageWidgets = value.imageWidgets.map((r) => ({
        ...mapPos(r),
        value: r.value,
      }));
      const imageRanges = value.imageRanges.map(mapPos);
      const hideWidgets = getHideDecorations(transaction.state, imageRanges);
      return {
        imageWidgets,
        imageRanges,
        hideWidgets,
      };
    },
    provide: (f) => {
      return EditorView.decorations.compute([f], (state) => {
        const { imageWidgets, hideWidgets } = state.field(f);
        return Decoration.set(imageWidgets.concat(hideWidgets), true);
      });
    },
  });
  return inlineImagesField;
};
