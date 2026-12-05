import {
  ceilDateTime,
  floorDateTime,
} from "@/Markwhen/utilities/dateTimeUtilities";
import { parseDateRange } from "@markwhen/parser";
import {
  toDateRange,
  type DateRange,
  type DateRangeIso,
} from "@markwhen/parser";
import { DateTime } from "luxon";
import { ref } from "vue";
import { dateRangeToString } from "@/Markwhen/utilities/dateRangeToString2";
import { usePage } from "@/Pages/composables/usePage";

export type EventCreationParams = {
  title?: string;
  description?: string;
  range?: DateRangeIso | string | null;
};

export const todayRange = () => ({
  fromDateTime: floorDateTime(DateTime.now(), "day"),
  toDateTime: ceilDateTime(DateTime.now(), "day"),
});

export const useNewEvent = () => {
  const showing = ref(false);

  const range = ref<DateRange>(todayRange());
  const title = ref<string>("Event");
  const details = ref<string>("");

  const setShowing = (show: boolean) => {
    showing.value = false;
  };

  const setTitle = (t: string) => {
    title.value = t;
  };

  const setDetails = (t: string) => {
    details.value = t;
  };

  const prompt = (params?: EventCreationParams) => {
    reset();
    if (params) {
      if (params.title) {
        title.value = params.title;
      }
      if (params.description) {
        details.value = params.description;
      }
      if (params.range) {
        if (typeof params.range === "string") {
          range.value = parseDateRange(`${params.range}:`) || todayRange();
        } else {
          range.value = toDateRange(params.range);
        }
      }
    }
    showing.value = true;
  };

  const reset = () => {
    title.value = "Event";
    range.value = todayRange();
    details.value = "";
  };

  const createEventWithValues = (
    createEvent: (param: {
      title: string;
      range: string;
      description: string;
    }) => void
  ) => {
    createEvent({
      title: title.value,
      range: dateRangeToString(range.value),
      description: details.value,
    });;
  };

  const setRange = (dateRange: DateRange) => {
    range.value = dateRange;
  };

  return {
    showing,
    title,
    details,
    range,
    setRange,
    setDetails,
    setTitle,
    setShowing,
    prompt,
    reset,
    createEventWithValues,
  };
};
