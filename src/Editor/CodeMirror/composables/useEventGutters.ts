import { type EventFinder } from "@/Views/ViewOrchestrator/useEventFinder";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import {
  RangeSet,
  RangeSetBuilder,
  RangeValue,
  StateEffect,
  StateField,
  type Transaction,
} from "@codemirror/state";
import {
  GutterMarker,
  type EditorView,
  gutter,
  type BlockInfo,
  type ViewUpdate,
} from "@codemirror/view";
import { hoveringPathEffect } from "./hoveringPath";
import { tagColorsChanged } from "./useColorPickerExtension";
import { useHoverExtension } from "./useHoverExtension";
import { iter, type Timeline } from "@markwhen/parser";
import { type Ref } from "vue";
import type { EventMap as EventMapStore } from "@/Markwhen/eventMapStore";
import type { OnOptionsMenu } from "@/Pages/composables/useOptionsMenu";
import type { ColorMap } from "@/Pages/composables/useColors";
import { SeparatorWidget } from "./useEventLines";
import { markwhenField, parseResult } from "./markwhenField";
import { InlineQuickInsertWidget } from "./useQuickInsert";
import { foldEffect, foldState, unfoldEffect } from "@codemirror/language";
import { downCaret, rightCaret } from "../utilities/icons";
import { OldFoldWidget } from "./useOldFold";

const svg = `<svg class="w-3" focusable="false" fill="currentColor" viewBox="4 4 16 16" data-testid="MoreVertIcon"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"></path></svg>`;

type GutterMarkerOptions = {
  primary: boolean;
  hasFold: boolean;
  folded: boolean;
  color?: string;
  muted: boolean;
  start: boolean;
  end: boolean;
  foldOnly: boolean;
};

class EventGutterRange extends RangeValue {
  constructor(
    readonly path: EventPath,
    readonly tag: string | undefined,
  ) {
    super();
  }

  eq(other: EventGutterRange): boolean {
    return (
      other instanceof EventGutterRange &&
      other.tag === this.tag &&
      other.path.length === this.path.length &&
      other.path.every((part, index) => part === this.path[index])
    );
  }
}

type EventGutterMatch = {
  from: number;
  to: number;
  value: EventGutterRange;
};

function eventGutterRangesFromTimeline(timeline: Timeline) {
  const ranges: EventGutterMatch[] = [];
  for (const { path, eventy } of iter(timeline.events, [])) {
    const whole = eventy?.textRanges?.whole;
    if (!eventy || !whole) {
      continue;
    }
    ranges.push({
      from: whole.from,
      to: Math.max(whole.to, whole.from + 1),
      value: new EventGutterRange(
        path,
        (eventy.tags && eventy.tags.length && eventy.tags[0]) || undefined,
      ),
    });
  }

  ranges.sort((a, b) => a.from - b.from || a.to - b.to);

  const builder = new RangeSetBuilder<EventGutterRange>();
  for (const range of ranges) {
    builder.add(range.from, range.to, range.value);
  }
  return builder.finish();
}

function isBetterEventRange(
  candidate: EventGutterMatch,
  current: EventGutterMatch | undefined,
) {
  if (!current) {
    return true;
  }
  const candidateLength = candidate.to - candidate.from;
  const currentLength = current.to - current.from;
  return (
    candidateLength < currentLength ||
    (candidateLength === currentLength && candidate.from > current.from)
  );
}

function findLeafEventRangeAt(
  ranges: RangeSet<EventGutterRange>,
  index: number,
): EventGutterMatch | undefined {
  let match: EventGutterMatch | undefined;
  const cursor = ranges.iter(index);
  while (cursor.value) {
    const { from, to, value } = cursor;
    if (from > index) {
      break;
    }
    if (from <= index && index < to) {
      const candidate = { from, to, value };
      if (isBetterEventRange(candidate, match)) {
        match = candidate;
      }
    }
    cursor.next();
  }
  return match;
}

function findEventStartInLine(
  ranges: RangeSet<EventGutterRange>,
  fromIndex: number,
  toIndex: number,
): EventGutterMatch | undefined {
  let match: EventGutterMatch | undefined;
  ranges.between(fromIndex, toIndex + 1, (from, to, value) => {
    if (fromIndex <= from && from <= toIndex) {
      match = { from, to, value };
      return false;
    }
  });
  return match;
}

function deepEqual(x: any, y: any): boolean {
  const ok = Object.keys,
    tx = typeof x,
    ty = typeof y;
  return x && y && tx === "object" && tx === ty
    ? ok(x).length === ok(y).length &&
        ok(x).every((key) => deepEqual(x[key], y[key]))
    : x === y;
}

function setStart(e: HTMLElement, start: boolean) {
  if (start) e.classList.add("rounded-t-full");
  return e;
}

function setEnd(e: HTMLElement, end: boolean) {
  if (end) e.classList.add("rounded-b-full");
  return e;
}

function setColor(
  e: HTMLElement,
  color: string | undefined,
  primary: boolean,
  muted: boolean,
) {
  if (primary) {
    if (color) {
      e.style.backgroundColor = `rgb(${color})`;
    } else {
      e.classList.add("cm-gutter-marker-default");
    }
  } else {
    if (color) {
      e.style.backgroundColor = `rgba(${color}, ${muted ? 0.5 : 1})`;
    } else {
      if (muted) {
        e.classList.add("cm-gutter-marker-muted", "rounded-full");
      } else {
        e.classList.add("cm-gutter-marker-default");
      }
    }
  }
  return e;
}

function setMuted(e: HTMLElement, muted: boolean) {
  if (muted) {
    e.style.height = "calc(100% - 4px)";
  }
  return e;
}

function colorMarker(opts: GutterMarkerOptions): HTMLElement {
  const { start, end, muted, color, primary } = opts;
  const marker = document.createElement("div");
  marker.classList.add("w-0.5", "h-full", "cm-gutter-marker-color-bar");
  setStart(marker, start);
  setEnd(marker, end);
  setMuted(marker, muted);
  setColor(marker, color, primary, muted);
  return marker;
}

class MwGutterMarker extends GutterMarker {
  constructor(private opts: GutterMarkerOptions) {
    super();
  }

  eq(other: MwGutterMarker): boolean {
    return other instanceof MwGutterMarker && deepEqual(this.opts, other.opts);
  }

  toDOM(view: EditorView): Node {
    const { primary, hasFold, folded, color, end, muted, foldOnly } = this.opts;
    const container = document.createElement("div");
    container.className =
      "flex flex-row items-center justify-end h-full cm-gutter-marker-container";
    const buttonHolder = document.createElement("div");
    buttonHolder.classList.add(
      "flex",
      "self-start",
      "items-center",
      "justify-center",
    );
    buttonHolder.style.height = "1lh";
    if ((primary && hasFold) || folded || foldOnly || hasFold) {
      buttonHolder.appendChild(folded ? rightCaret() : downCaret());
    }

    if (primary) {
      const button = document.createElement("button");
      button.className =
        "h-full flex flex-row items-center justify-center w-4 optionsButton relative";
      const left = button.appendChild(document.createElement("div"));
      left.innerHTML = svg;
      buttonHolder.appendChild(button);
    } else {
      const spacer = buttonHolder.appendChild(document.createElement("div"));
      spacer.style.width = "1rem";
    }
    container.appendChild(buttonHolder);
    container.appendChild(colorMarker(this.opts));
    return container;
  }
}

export const useEventGutters = (
  eventMap: EventMapStore,
  eventFinder: EventFinder,
  hoveringEventPaths: Ref<EventPath | undefined>,
  onOptionsMenu: OnOptionsMenu,
  colorMap: Ref<ColorMap>,
  choosingColor: Ref<boolean>,
  hoverEffectsEnabled: { readonly value: boolean },
) => {
  const eventGutterRanges = StateField.define<RangeSet<EventGutterRange>>({
    create(state) {
      return eventGutterRangesFromTimeline(state.field(markwhenField));
    },
    update(ranges, transaction: Transaction) {
      for (const effect of transaction.effects) {
        if (effect.is(parseResult)) {
          return eventGutterRangesFromTimeline(effect.value);
        }
      }
      return transaction.docChanged ? ranges.map(transaction.changes) : ranges;
    },
  });

  const hoverGutterEffect = StateEffect.define<
    { from: number; to: number; color?: string } | undefined
  >();
  const hoverGutterField = StateField.define<
    { from: number; to: number; color?: string } | undefined
  >({
    create(state) {
      return undefined;
    },
    update(value, transaction) {
      for (const ef of transaction.effects) {
        if (ef.is(hoverGutterEffect)) {
          return ef.value;
        }
      }
      if (value && transaction.docChanged) {
        return {
          color: value?.color,
          from: transaction.changes.mapPos(value.from),
          to: transaction.changes.mapPos(value.to),
        };
      }
      return value;
    },
  });

  const activeEvent = StateField.define<
    | {
        path: EventPath;
        from: number;
        to: number;
        color?: string;
      }
    | undefined
  >({
    create() {
      return undefined;
    },
    update(activeEvents, transaction) {
      if (
        !transaction.selection &&
        !transaction.effects.some((effect) => effect.is(tagColorsChanged))
      ) {
        if (activeEvents && transaction.docChanged) {
          return {
            ...activeEvents,
            from: transaction.changes.mapPos(activeEvents.from),
            to: transaction.changes.mapPos(activeEvents.to),
          };
        }
        return activeEvents;
      }

      const ranges = transaction.state.field(eventGutterRanges, false);
      if (!ranges) {
        return activeEvents;
      }
      for (const range of transaction.state.selection.ranges) {
        const eventRange = findLeafEventRangeAt(ranges, range.head);
        if (eventRange) {
          return {
            from: eventRange.from,
            to: eventRange.to,
            path: eventRange.value.path,
            color: eventRange.value.tag
              ? colorMap.value["default"][eventRange.value.tag]
              : undefined,
          };
        }
      }
      return undefined;
    },
  });

  const hoverExtension = useHoverExtension(
    eventMap,
    eventFinder,
    hoveringEventPaths,
    colorMap,
    choosingColor,
    hoverEffectsEnabled,
  );

  const elTree = (size: number, target: HTMLElement) => {
    const list = [target];
    for (let i = 0; i < size; i++) {
      const next = list[i].parentElement;
      if (next) {
        list.push(next);
      } else {
        break;
      }
    }
    return list;
  };

  function hasFold(view: EditorView, line: BlockInfo): boolean {
    return !!view.state.field(markwhenField).foldables[line.from];
  }

  function isFolded(view: EditorView, line: BlockInfo): boolean {
    let folded = false;
    view.state
      .field(foldState)
      .between(line.from, line.to, (from, to, fold) => {
        folded = true;
        return false;
      });
    return folded;
  }

  function markerForLine(view: EditorView, line: BlockInfo) {
    const hover = view.plugin(hoverExtension);
    const range = hover?.hoveringRange;
    const hasfold = hasFold(view, line);
    const folded = isFolded(view, line);
    if (range) {
      if (line.from <= range.from && line.to >= range.from) {
        return new MwGutterMarker({
          primary: true,
          hasFold: hasfold,
          folded,
          color: hover.color,
          end: line.to === range.to - 1,
          start: true,
          muted: false,
          foldOnly: false,
        });
      }
      if (line.from >= range.from && line.to <= range.to) {
        return new MwGutterMarker({
          primary: false,
          hasFold: hasfold,
          folded,
          color: hover.color,
          start: false,
          end: line.to === range.to - 1,
          muted: false,
          foldOnly: false,
        });
      }
    }
    const active = view.state.field(activeEvent);
    if (active) {
      if (line.from <= active.from && line.to >= active.from) {
        return new MwGutterMarker({
          primary: true,
          hasFold: hasfold,
          folded,
          color: active.color,
          end: line.to === active.to - 1,
          start: true,
          muted: false,
          foldOnly: false,
        });
      }
      if (line.from >= active.from && line.to <= active.to) {
        return new MwGutterMarker({
          color: active.color,
          muted: false,
          start: false,
          end: line.to === active.to,
          folded,
          hasFold: hasfold,
          primary: false,
          foldOnly: false,
        });
      }
    }
    const hoverGutter = view.state.field(hoverGutterField);
    if (hoverGutter) {
      if (line.from <= hoverGutter.from && line.to >= hoverGutter.from) {
        return new MwGutterMarker({
          primary: true,
          hasFold: hasfold,
          folded,
          color: hoverGutter.color,
          start: true,
          end: line.to === hoverGutter.to - 1,
          muted: false,
          foldOnly: false,
        });
      }
      if (line.from >= hoverGutter.from && line.to <= hoverGutter.to) {
        return new MwGutterMarker({
          primary: false,
          hasFold: hasfold,
          folded,
          color: hoverGutter.color,
          start: false,
          end: line.to === hoverGutter.to,
          muted: false,
          foldOnly: false,
        });
      }
    }
    const eventStart = findEventStartInLine(
      view.state.field(eventGutterRanges, false) || RangeSet.empty,
      line.from,
      line.to,
    );
    if (eventStart) {
      const color = eventStart.value.tag
        ? colorMap.value["default"][eventStart.value.tag] || ""
        : "";
      return new MwGutterMarker({
        color,
        muted: true,
        start: false,
        end: eventStart.to === line.to,
        primary: false,
        folded,
        hasFold: hasfold,
        foldOnly: false,
      });
    }
    if (hasfold) {
      return new MwGutterMarker({
        primary: false,
        hasFold: hasfold,
        folded,
        color: "blue",
        end: false,
        start: true,
        muted: false,
        foldOnly: true,
      });
    }
    return null;
  }

  const hoverGutter = gutter({
    class: "cm-gutter-hover",
    lineMarker(view: EditorView, line: BlockInfo) {
      try {
        return markerForLine(view, line);
      } catch (e) {
        return null;
      }
    },
    lineMarkerChange(update: ViewUpdate) {
      if (update.selectionSet) {
        return true;
      }
      if (update.docChanged) {
        return true;
      }
      for (const transaction of update.transactions) {
        for (const effect of transaction.effects) {
          if (
            effect.is(hoveringPathEffect) ||
            effect.is(hoverGutterEffect) ||
            effect.is(tagColorsChanged) ||
            effect.is(parseResult) ||
            effect.is(foldEffect) ||
            effect.is(unfoldEffect)
          ) {
            return true;
          }
        }
      }
      return false;
    },
    initialSpacer() {
      return new MwGutterMarker({
        start: false,
        end: false,
        muted: false,
        folded: true,
        hasFold: true,
        primary: true,
        foldOnly: false,
      });
    },
    widgetMarker(view, widget, block) {
      if (
        widget instanceof SeparatorWidget ||
        widget instanceof InlineQuickInsertWidget ||
        widget instanceof OldFoldWidget
      ) {
        return null;
      } else {
        return markerForLine(view, block);
      }
    },
    domEventHandlers: {
      mouseover(view, line, event) {
        if (!hoverEffectsEnabled.value) {
          return false;
        }
        const eventPath = eventMap.value(line.from);
        view.dispatch({
          effects: hoveringPathEffect.of(
            eventPath ? eventMap.value(eventPath) : undefined,
          ),
        });
        return false;
      },
      click(view, line, event) {
        const button = elTree(3, event.target as HTMLElement).find((e) =>
          e.classList.contains("optionsButton"),
        );
        if (button) {
          return onOptionsMenu(line.from, button);
        }
        const foldButton = elTree(3, event.target as HTMLElement).find((e) =>
          e.classList.contains("foldButton"),
        );
        if (!foldButton) {
          return false;
        }
        const foldableAtIndex =
          view.state.field(markwhenField).foldables[line.from];
        const effect = (isFolded(view, line) ? unfoldEffect : foldEffect).of({
          from: foldableAtIndex.foldStartIndex || foldableAtIndex.startIndex!,
          to: foldableAtIndex.endIndex,
        });
        view.dispatch({
          effects: effect,
        });
        return true;
      },
    },
  });

  return {
    hoverGutter,
    hoverGutterEffect,
    hoverExtension,
    hoverGutterField,
    activeEvent,
    eventGutterRanges,
  };
};
