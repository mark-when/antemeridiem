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
import type {
  DocumentState,
  EventPath,
  InteractionState,
  ViewThemePayload,
} from "./useStateSerializer";

export const useViewOrchestrator = (frames: Ref<Set<HTMLIFrameElement>>) => {
  const trigger = ref(false);
  const listeners = ref<MessageListeners<TimelineSpecificMessages>>({});
  const lpc = useLpc<TimelineSpecificMessages>(frames, listeners);

  const jumpToRange = (range: DateRange | DateRangeIso) =>
    lpc.request("jumpToRange", {
      dateRangeIso: "fromDateTimeIso" in range ? range : toDateRangeIso(range),
    });

  const jumpToPath = (path: EventPath) =>
    lpc.request("jumpToPath", {
      path: toRaw(path),
    });

  const pushTheme = (theme: ViewThemePayload) => lpc.pushTheme(theme);
  const pushDocument = (doc: DocumentState) => lpc.pushDocument(doc);
  const pushInteraction = (interaction: InteractionState) =>
    lpc.pushInteraction(interaction);

  return {
    lpc,
    trigger,
    listeners,
    jumpToRange,
    jumpToPath,
    pushTheme,
    pushDocument,
    pushInteraction,
  };
};
