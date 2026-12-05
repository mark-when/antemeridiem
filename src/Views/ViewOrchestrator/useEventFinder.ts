import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import type { EventGroup, Eventy } from "@markwhen/parser";
import { get } from "@markwhen/parser";
import { unref, type Ref, computed, type MaybeRef } from "vue";

export function getNode(
  path: EventPath | undefined,
  root: EventGroup
): Eventy | undefined {
  if (!path) {
    return;
  }
  return root ? get(root, path) : undefined;
}
export type EventFinder = (
  path: MaybeRef<EventPath | undefined>
) => Ref<Eventy | undefined>;

export const useEventFinder =
  (transformed: Ref<EventGroup | undefined>): EventFinder =>
  (path: MaybeRef<EventPath | undefined>) =>
    computed(() => {
      if (!path) {
        return undefined;
      }
      const eventPath = unref(path);
      if (!eventPath) {
        return undefined;
      }
      try {
        return unref(transformed)
          ? get(unref(transformed)!, eventPath)
          : undefined;
      } catch {
        return undefined;
      }
    });
