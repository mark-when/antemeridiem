import { computed } from "vue";
import lunr from "lunr";
import type { useMarkwhen } from "@/Markwhen/useMarkwhen";
import {
  toDateRange,
  type Block,
  type Event,
  type Image,
} from "@markwhen/parser";
import { DateTime } from "luxon";
import {
  searchDate as searchDateFromEditor,
  type DisplayScale,
} from "@markwhen/editor";
import { isEvent, iter } from "@markwhen/parser";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import type { useEventMap } from "@/Markwhen/eventMapStore";

export type SearchState = "ready" | "indexing" | "uninitialized";
interface SearchDocument {
  path: string;
  dateTime: string;
  supplemental: string;
  description: string;
  tags: string;
}

export const searchDate = (
  input: string,
  scale: DisplayScale = "day",
  referenceDate?: Date,
) => searchDateFromEditor(input, scale, referenceDate);

export const useSearch = (
  eventMap: ReturnType<typeof useEventMap>,
  markwhen: ReturnType<typeof useMarkwhen>
) => {
  const eventToDocument = (e: Event, path: EventPath): SearchDocument => ({
    path: JSON.stringify(path),
    dateTime: toDateRange(e.dateRangeIso).fromDateTime.toLocaleString(
      DateTime.DATETIME_HUGE
    ),
    supplemental: e.supplemental
      .map((s) => {
        if (s.type === "image") {
          return (s as Image).altText + " " + (s as Image).link;
        } else if (s.type === "paragraphBreak") {
          return "";
        } else {
          return (s as Block).raw;
        }
      })
      .join(" "),
    description: e.firstLine.restTrimmed,
    tags: e.tags.join(" "),
  });

  const eventSearchDocuments = computed(() => {
    const documents = [] as SearchDocument[];
    for (const { eventy } of iter(markwhen.markwhen.value.events)) {
      if (isEvent(eventy)) {
        documents.push(eventToDocument(eventy, eventMap.value(eventy)!));
      } else {
        documents.push({
          path: eventy.textRanges?.whole
            ? JSON.stringify(eventMap.value(eventy.textRanges.whole.from))
            : "",
          dateTime:
            eventy.range?.fromDateTime.toLocaleString(DateTime.DATETIME_HUGE) ||
            "",
          supplemental: "",
          description: eventy.title || "",
          tags: (eventy.tags || []).join(" "),
        });
      }
    }
    return documents;
  });

  const searchIndex = computed(() => {
    const index = lunr(function () {
      this.ref("path");
      this.field("supplemental");
      this.field("description");
      this.field("dateTime");
      this.field("tags");

      eventSearchDocuments.value.forEach((e) => this.add(e));
    });
    return index;
  });

  const search = (input?: string) => {
    if (!input) {
      return;
    }
    const result = searchDate(input, "day");
    const searchTerm = input
      .replace(/[^a-zA-Z0-9\s]/, "")
      .replace(/[a-zA-Z]{2,}/, (substring) => `+${substring}~1`);
    return [...result, ...searchIndex.value.search(searchTerm)];
  };

  return { searchIndex, search };
};
