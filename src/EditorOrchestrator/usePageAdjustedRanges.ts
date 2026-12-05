import { ref, watchEffect, type MaybeRef } from "vue";
import type { EventFinder } from "@/Views/ViewOrchestrator/useEventFinder";
import { getLast, isEvent } from "@markwhen/parser";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import type { Eventy } from "@markwhen/parser";

export function rangeInText(node: Eventy) {
  if (isEvent(node)) {
    return node.textRanges.whole;
  } else {
    const lastOfGroup = getLast(node).node;
    return {
      from: node.textRanges!.whole.from,
      to: lastOfGroup.textRanges!.whole.to
    };
  }
}

export const rangeInTextWithOffset = (
  e: MaybeRef<EventPath>,
  eventFinder: EventFinder
) => {
  const range = ref<{ from: number; to: number }>();
  const node = eventFinder(e);

  watchEffect(() => {
    let from: number | undefined, to: number | undefined;
    if (!node.value) {
      range.value = undefined;
    } else if (isEvent(node.value)) {
      from = node.value.textRanges.whole.from;
      to = node.value.textRanges.whole.to;
    } else {
      const nodeGroup = node.value
      from = nodeGroup.textRanges!.whole.from;

      const lastOfGroup = getLast(node.value).node;
      to = lastOfGroup.textRanges?.whole.to; 
      to = to ?? nodeGroup.textRanges!.whole.to;
    }
    range.value =
      !isNaN(from as number) && !isNaN(to as number)
        ? {
            from: from!,
            to: to!,
          }
        : undefined;
  });

  return range;
};
