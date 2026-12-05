import type { Path, Timeline } from "@markwhen/parser";
import { isEvent, iter } from "@markwhen/parser";

export const indexOfFirstNode = (timeline: Timeline) => {
  let skipFirstGroup = true;
  for (let { eventy } of iter(timeline.events, [])) {
    if (eventy) {
      if (isEvent(eventy)) {
        return eventy.textRanges.whole.from;
      }
      if (!eventy.textRanges) {
        if (skipFirstGroup) {
          skipFirstGroup = false;
          continue;
        }
        return -1;
      }
      return eventy.textRanges!.whole.from || -1;
    }
  }
  return -1;
};
