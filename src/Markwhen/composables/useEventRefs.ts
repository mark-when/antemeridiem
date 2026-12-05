import { COMPLETION_REGEX } from "@markwhen/parser";
import type { Event } from "@markwhen/parser";
import {
  ref,
  watchEffect,
  type Ref,
  unref,
  computed,
  type MaybeRefOrGetter,
  toValue,
} from "vue";
import {
  dateRangeIsoComparator,
  stringArrayComparator,
  supplementalComparator,
  matchedListItemsComparator,
  bothDefined,
  recurrenceComparator,
} from "@/Markwhen/utilities/eventComparator";
import { toInnerHtml } from "@/Markwhen/utilities/innerHtml";
import { usePage } from "@/Pages/composables/usePage";
import type { ColorMap } from "@/Pages/composables/useColors";

const cachedComputed = <T>(
  val: () => T | undefined,
  comparator: (a: T | undefined, b: T | undefined) => boolean,
  condition: () => boolean,
  defaultValue?: T
) => {
  // @ts-ignore
  const r: Ref<T | undefined> = ref(defaultValue ? defaultValue : undefined);
  watchEffect(() => {
    if (!condition()) {
      return;
    }
    const value = val();
    if (typeof value === "undefined") {
      r.value = undefined;
    } else if (!r.value || !comparator(r.value, value)) {
      r.value = value;
    }
  });
  return r;
};

export const useEventRefsExternal = (
  eventNode: Ref<Event | undefined>,
  colorMap: MaybeRefOrGetter<ColorMap | undefined>,
  isEventRow: () => boolean = () => true
) => {
  const event = computed(() => eventNode.value);
  const cachedEventComputed = <T>(
    val: () => T,
    comparator: (a: T, b: T) => boolean = (a, b) => a === b,
    defaultValue?: T
  ) =>
    cachedComputed(
      val,
      (a, b) => bothDefined(a, b) && comparator(a!, b!),
      isEventRow,
      defaultValue
    );

  // @ts-ignore
  const source = computed<string>(() => eventNode.value!.source);
  const eventRange = cachedEventComputed(
    () => unref(event)!.dateRangeIso,
    dateRangeIsoComparator
  );

  const eventLocations = cachedEventComputed(() => {
    const e = unref(event);
    return e?.properties?.location ?? e?.properties?.locations;
  }, stringArrayComparator);

  const completed = cachedEventComputed(() => unref(event)?.completed);

  const supplemental = cachedEventComputed(
    () => unref(event)?.supplemental || [],
    supplementalComparator
  );

  const percent = cachedEventComputed(() => unref(event)?.percent);

  const matchedListItems = cachedEventComputed(
    () => unref(event)?.matchedListItems || [],
    matchedListItemsComparator
  );

  const tags = cachedEventComputed(
    () => unref(event)?.tags || [],
    stringArrayComparator
  );

  const color = ref<string>();
  watchEffect(() => {
    if (!isEventRow()) {
      return;
    }
    const cm = toValue(colorMap);
    const eventColor =
      tags.value?.length && !!cm ? cm[source.value][tags.value[0]] : undefined;
    if (color.value !== eventColor) {
      color.value = eventColor;
    }
  });

  const dateText = cachedEventComputed(() => {
    const e = unref(event);
    if (e?.textRanges.recurrence?.content) {
      return e.textRanges.recurrence.content;
    }
    return toInnerHtml(e?.firstLine.datePart || "");
  });

  const titleHtml = cachedEventComputed(() => {
    const ed = unref(event)?.firstLine.restTrimmed;
    if (!ed) {
      return "";
    }
    return toInnerHtml(
      ed.replace(COMPLETION_REGEX, (a, b) => a.substring(b.length))
    );
  });

  const recurrence = cachedEventComputed(
    () => unref(event)?.recurrence,
    recurrenceComparator
  );

  return {
    eventRange,
    eventLocations,
    supplemental,
    percent,
    matchedListItems,
    tags,
    color,
    dateText,
    titleHtml,
    completed,
    recurrence,
  };
};

export const useEventRefs = (
  eventNode: Ref<Event | undefined>,
  isEventRow: () => boolean = () => true
) => {
  const { colorMap } = usePage();
  return useEventRefsExternal(eventNode, colorMap, isEventRow);
};
