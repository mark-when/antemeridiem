import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import { StateField } from "@codemirror/state";
import { iter } from "@markwhen/parser";
import type { Timeline } from "@markwhen/parser";
import { markwhenField, parseResult } from "./markwhenField";

export type EventMap = {
  keys: number[];
  map: Map<number, EventPath>;
};
function mapFromMarkwhen(mw: Timeline): EventMap {
  const map: EventMap = {
    keys: [],
    map: new Map<number, EventPath>(),
  };
  for (const { path, eventy } of iter(mw.events, [])) {
    if (eventy) {
      const stringIndex = eventy.textRanges?.whole.from;
      if (stringIndex !== undefined) {
        map.keys.push(stringIndex);
        map.map.set(stringIndex, path);
      }
    }
  }
  if (map.keys.length !== map.map.size) {
    throw new Error("Mismatched keys and map size");
  }
  map.keys.sort((a, b) => a - b);
  return map;
}

export const getter = (index: number, { keys, map }: EventMap) => {
  if (!keys.length || index < keys[0]) {
    return undefined;
  }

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
  return map.get(keys[right]);
};

export const useNodeRanges = () => {
  const nodeRanges = StateField.define<EventMap>({
    create(state) {
      return mapFromMarkwhen(state.field(markwhenField));
    },
    update(mapping, transaction) {
      for (const effect of transaction.effects) {
        if (effect.is(parseResult)) {
          return mapFromMarkwhen(effect.value);
        }
      }
      if (transaction.docChanged) {
        mapping.keys = mapping.keys.map((k) => transaction.changes.mapPos(k));
        const newMap = new Map<number, EventPath>();
        mapping.map.forEach((value, key) => {
          newMap.set(transaction.changes.mapPos(key), value);
        });
        mapping.map = newMap;
      }
      return mapping;
    },
  });
  return nodeRanges;
};
