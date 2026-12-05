// import { useEventDetailStore } from "@/EventDetail/eventDetailStore";
import {
  toDateRangeIso,
  type DateRange,
  type DateRangeIso,
} from "@markwhen/parser";
import { ref, type Ref, toRaw } from "vue";
import {
  type TimelineSpecificMessages,
  useLpc,
  type MessageListeners,
} from "./useLpc";
import type { EventPath } from "./useStateSerializer";

export const useViewOrchestrator = (frames: Ref<Set<HTMLIFrameElement>>) => {
  const trigger = ref(false);
  const listeners = ref<MessageListeners<TimelineSpecificMessages>>({});
  const lpc = useLpc<TimelineSpecificMessages>(frames, listeners);

  const jumpToRange = (range: DateRange | DateRangeIso) =>
    lpc.postRequest("jumpToRange", {
      dateRangeIso: "fromDateTimeIso" in range ? range : toDateRangeIso(range),
    });

  const jumpToPath = (path: EventPath) => {
    lpc.postRequest("jumpToPath", {
      path: toRaw(path),
    });
  };
  return {
    lpc,
    trigger,
    listeners,
    jumpToRange,
    jumpToPath,
  };
};
