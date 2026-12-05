import { StateField, EditorState, StateEffect } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  WidgetType,
  type DecorationSet,
} from "@codemirror/view";
import {
  EventGroup,
  type Eventy,
  isEvent,
  toDateRange,
} from "@markwhen/parser";
import { DateTime } from "luxon";
import { hoveringPathEffect } from "./hoveringPath";
import { markwhenField } from "./markwhenField";

const collapse = (
  eventGroup: EventGroup,
  olderThan: DateTime
): {
  collapsed: boolean;
  groups: Eventy[][];
} => {
  const groups: Eventy[][] = [];
  let group: Eventy[] = [];
  let collapsed = true;
  for (let i = 0; i < eventGroup.children.length; i++) {
    const eventy = eventGroup.children[i];
    if (isEvent(eventy)) {
      const dr = toDateRange(eventy.dateRangeIso);
      if (olderThan.diff(dr.toDateTime).as("days") > 0) {
        group.push(eventy);
      } else {
        collapsed = false;
        if (group.length) {
          groups.push(group);
        }
        group = [];
      }
    } else {
      const children = collapse(eventy, olderThan);
      collapsed &&= children.collapsed;
      if (children.collapsed) {
        group.push(eventy);
      } else {
        groups.push(...children.groups);
      }
    }
  }
  if (group.length) {
    groups.push(group);
  }
  return { collapsed, groups };
};

function count(eventy: Eventy): number {
  if (isEvent(eventy)) {
    return 1;
  }
  return eventy.children.reduce((prev, curr) => prev + count(curr), 0);
}

const rangesFromGroups = (groups: Eventy[][]) => {
  const ranges = [];
  for (const group of groups) {
    ranges.push(
      group.reduce(
        (prev, curr) => {
          let { from, to } = curr.textRanges.whole;
          if (!isEvent(curr)) {
            to++;
          }
          return {
            from: prev.from === -1 ? from : Math.min(prev.from, from),
            to: prev.to === -1 ? to : Math.max(prev.to, to),
            count: prev.count + count(curr),
          };
        },
        { from: -1, to: -1, count: 0 }
      )
    );
  }
  return ranges.sort((a, b) => a.from - b.from);
};

const expandOldEffect = StateEffect.define<number>();

export class OldFoldWidget extends WidgetType {
  constructor(readonly num: number) {
    super();
  }

  toDOM(view: EditorView): HTMLElement {
    const d = document.createElement("div");
    d.classList.add("cm-collapsed-old");
    d.onclick = () => {
      view.dispatch({ effects: expandOldEffect.of(view.posAtDOM(d)) });
    };
    d.onmouseenter = () => {
      view.dispatch({ effects: hoveringPathEffect.of(undefined) });
    };
    const child = d.appendChild(document.createElement("div"));
    child.classList.add("cm-collapsed-old-inner");
    child.classList.add();
    const left = child.appendChild(document.createElement("div"));
    left.classList.add("spacer-line", "spacer-line-left");
    const button = child.appendChild(document.createElement("button"));
    const right = child.appendChild(document.createElement("div"));
    right.classList.add("spacer-line", "spacer-line-right");
    button.classList.add("rounded-sm", "px-3", "py-1");
    button.textContent = ">30 days ago (" + this.num + ")";
    return d;
  }

  ignoreEvent(event: Event): boolean {
    return true; //false;
  }
}

export function useOldFold() {
  const olderThanGroups = StateField.define({
    create(state: EditorState) {
      const groups = collapse(
        state.field(markwhenField).events,
        DateTime.now().minus({ months: 1 })
      );
      return rangesFromGroups(groups.groups);
    },
    update(value, transaction) {
      return value;
    },
  });

  const f = StateField.define<DecorationSet>({
    create(state: EditorState) {
      return Decoration.set(
        state.field(olderThanGroups).map((g) => {
          return Decoration.replace({
            widget: new OldFoldWidget(g.count),
            block: true,
          }).range(g.from, g.to - 1);
        })
      );
    },
    update(value, transaction) {
      for (const effect of transaction.effects) {
        if (effect.is(expandOldEffect)) {
          return value.update({
            filterFrom: effect.value,
            filter(from, to, deco) {
              if (from <= effect.value && effect.value <= to) {
                return false;
              }
              return true;
            },
          });
        }
      }
      return value.map(transaction.changes);
    },
    provide: (f) => [
      EditorView.decorations.from(f),
      EditorView.atomicRanges.of((v) => {
        return v.state.field(f);
      }),
    ],
  });

  return { olderThanGroups, f };
}
