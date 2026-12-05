import type { EventFinder } from "@/Views/ViewOrchestrator/useEventFinder";
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import {
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  Decoration,
  type ViewUpdate,
  hasHoverTooltips,
} from "@codemirror/view";
import { ref, type Ref } from "vue";
import { RangeSetBuilder } from "@codemirror/state";
import { rangeInTextWithOffset } from "@/EditorOrchestrator/usePageAdjustedRanges";
import type { EventMap } from "@/Markwhen/eventMapStore";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import { hoveringPathEffect, hoveringPathField } from "./hoveringPath";
import type { Sourced } from "@/Markwhen/composables/useTransform";
import type { Eventy } from "@markwhen/parser";
import type { ColorMap } from "@/Pages/composables/useColors";

const hoveringEventLineMark = Decoration.line({ class: "cm-event-hover-line" });

export const lastHoverPosition = ref<number>();

export function rangeIncludes(
  range: { from: number; to: number },
  otherRange: { from: number; to: number },
): boolean {
  // range: |---------------------|
  // otherRange:    |-----|
  return otherRange.from < range.to && otherRange.to > range.from;
}

export const useHoverExtension = (
  eventMap: EventMap,
  eventFinder: EventFinder,
  hoveringEventPaths: Ref<EventPath | undefined>,
  colorMap: Ref<ColorMap>,
  choosingColor: Ref<boolean>,
  hoverEffectsEnabled: { readonly value: boolean },
) => {
  const { canHover } = useIsTouchscreen();

  const hoverExtension = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      hoveringRange: { from: number; to: number } | undefined;
      hoveringEventPaths?: EventPath;
      hoveringNode: Eventy | undefined;
      color: string | undefined;

      constructor(view: EditorView) {
        this.decorations = Decoration.set([]);
      }
      update(viewUpdate: ViewUpdate) {
        for (const tr of viewUpdate.transactions) {
          for (const effect of tr.effects) {
            if (effect.is(hoveringPathEffect)) {
              this.hoveringEventPaths = effect.value;
              hoveringEventPaths.value = effect.value;
            }
          }
        }
        if (!hoverEffectsEnabled.value) {
          this.decorations = Decoration.set([]);
          this.hoveringRange = undefined;
          this.hoveringNode = undefined;
          this.color = undefined;
          return;
        }
        if (viewUpdate.docChanged) {
          // We don't want to needlessly go through the whole doc every time to recompute the map, so,
          // if changes have been made, skip (and only recompute if it's an actual hover event)
          if (this.hoveringRange) {
            const to = Math.min(
              this.hoveringRange.to - 1,
              viewUpdate.state.doc.length,
            );
            this.hoveringRange = {
              from: viewUpdate.changes.mapPos(this.hoveringRange.from),
              to: viewUpdate.changes.mapPos(to),
            };
          }
          this.decorations = this.decorations.map(viewUpdate.changes);
          return;
        }
        if (!this.hoveringEventPaths) {
          this.decorations = Decoration.set([]);
          this.hoveringRange = undefined;
          this.hoveringNode = undefined;
          this.color = undefined;
        } else {
          const node = eventFinder(this.hoveringEventPaths);
          if (
            node.value &&
            (node.value as Sourced<Eventy>).source === "default"
          ) {
            const range = rangeInTextWithOffset(
              this.hoveringEventPaths,
              eventFinder,
            );
            if (range.value) {
              this.hoveringRange = range.value;
              this.hoveringNode = node.value;
              const tags = this.hoveringNode.tags || [];
              if (tags.length) {
                this.color = colorMap.value["default"][tags[0]];
              } else {
                this.color = undefined;
              }
              const builder = new RangeSetBuilder<Decoration>();
              for (const { from, to } of viewUpdate.view.visibleRanges) {
                let pos = from;
                while (pos <= to) {
                  const line = viewUpdate.view.lineBlockAt(pos);
                  if (rangeIncludes(line, range.value)) {
                    builder.add(line.from, line.from, hoveringEventLineMark);
                  }
                  pos = line.to + 1;
                }
              }
              this.decorations = builder.finish();
            }
          }
        }
      }
    },
    {
      decorations: (v) => v.decorations,
      eventHandlers: {
        mouseover(e: MouseEvent, view: EditorView) {
          if (!hoverEffectsEnabled.value) {
            return false;
          }
          if (!canHover.value) {
            return;
          }
          if (choosingColor.value) {
            return false;
          }
          lastHoverPosition.value =
            view.posAtCoords({ x: e.x, y: e.y }) || undefined;
          if (!lastHoverPosition.value) {
            return false;
          }
          const eventPath = eventMap.value(lastHoverPosition.value);
          view.dispatch({
            effects: hoveringPathEffect.of(
              eventPath ? eventMap.value(eventPath) : undefined,
            ),
          });
          return false;
        },
        mouseleave(e: MouseEvent, view: EditorView) {
          if (!hoverEffectsEnabled.value) {
            return false;
          }
          if (!canHover.value) {
            return;
          }
          if (hasHoverTooltips(view.state)) {
            return;
          }
          lastHoverPosition.value = undefined;
          if (choosingColor.value) {
            return false;
          }
          view.dispatch({
            effects: [hoveringPathEffect.of(undefined)],
          });
          return false;
        },
      },
    },
  );

  return hoverExtension;
};
