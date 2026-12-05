import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import { iter } from "@markwhen/parser";
import type { Event, Eventy } from "@markwhen/parser";
import { computed } from "vue";
import type { EventFinder } from "@/Views/ViewOrchestrator/useEventFinder";
// import { useTransformStore } from "./transformStore";
// import { useCodeMirrorStore } from "@/Editor/CodeMirror/codeMirrorStore";
import type { useTransform } from "./useTransform";
import type { Sourced } from "./composables/useTransform";

type EventPathMap = [number[], Map<number, EventPath>];

const buildMap = (events: Eventy | undefined): EventPathMap => {
  const keys = [] as number[];
  const map = new Map<number, EventPath>();

  if (!events) {
    return [keys, map];
  }

  // TODO: this doesn't need to run as often, or make it more efficient/smarter
  for (const { path, eventy } of iter(events, [])) {
    if (!eventy) {
      continue;
    }
    const sourced = eventy as Sourced<Eventy>;
    if (sourced.source && sourced.source !== "default") {
      continue;
    }
    const stringIndex = eventy.textRanges?.whole.from;
    if (stringIndex !== undefined) {
      keys.push(stringIndex);
      map.set(stringIndex, path);
    }
  }

  if (keys.length !== map.size) {
    throw new Error("Mismatched keys and map size");
  }
  return [keys, map];
};

const getter = (index: number, keys: number[], map: Map<number, EventPath>) => {
  let left = 0;
  let right = keys.length - 1;
  while (left <= right) {
    let mid = Math.floor((right + left) / 2);
    if (keys[mid] === index) {
      return map.get(keys[mid]);
    } else if (keys[mid] < index) {
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }
  if (keys[left] < keys[right]) {
    return map.get(keys[left]);
  }
  return map.get(keys[right]);
};

const indexFromEventOrIndex = (
  eventOrStartIndexOrPath: number | Event | EventPath,
  eventFinder: EventFinder
): number | undefined => {
  if (typeof eventOrStartIndexOrPath === "number") {
    return eventOrStartIndexOrPath;
  }
  if (Array.isArray(eventOrStartIndexOrPath)) {
    const node = eventFinder(eventOrStartIndexOrPath).value;
    if (node) {
      if ((node as Sourced<Eventy>).source === "default") {
        return node.textRanges?.whole.from;
      }
      return undefined;
    }
    console.error("Not a valid path", eventOrStartIndexOrPath);
    throw new Error("Not a valid path");
  }
  return eventOrStartIndexOrPath.textRanges.whole.from;
};

export type EventMap = ReturnType<typeof useEventMap>;

export const useEventMap = (
  transform: ReturnType<typeof useTransform>,
  eventFinder: EventFinder
) => {
  const transformedMap = computed(() => {
    const [keys, map] = buildMap(transform.transformedEvents.value);
    keys.sort((a, b) => a - b);
    return (eventOrStartIndexOrPath: number | Event | EventPath) => {
      const index = indexFromEventOrIndex(eventOrStartIndexOrPath, eventFinder);
      if (index) {
        return getter(index, keys, map);
      }
    };
  });
  return transformedMap;
};
