import { computed, shallowRef, watch, type ShallowRef, type Ref } from "vue";
import { ranges } from "@/utilities/ranges";
import { DateTime } from "luxon";
import equal from "fast-deep-equal";
import type { Timeline } from "@markwhen/parser";

export const useMarkwhen = (markwhen: ShallowRef<Timeline>) => {
  const range = computed(
    () =>
      ranges(markwhen.value.events, 100) || {
        fromDateTime: DateTime.now().minus({ years: 5 }),
        toDateTime: DateTime.now().plus({ years: 5 }),
      }
  );

  const metadata = computed(() => {})//markwhen.value.metadata);
  const header: Ref<any> = shallowRef<any>(markwhen.value.header);

  watch(markwhen, (mw) => {
    if (!equal(mw.header, header.value)) {
      header.value = mw.header;
    }
  });

  return {
    // getters
    markwhen,
    range,
    metadata,
    header,
  };
};
