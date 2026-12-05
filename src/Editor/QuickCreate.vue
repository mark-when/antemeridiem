<script setup lang="ts">
import { ref } from "vue";
import type { QuickDurationAmount } from "./QuickDuration.vue";
import type { DateRange } from "@markwhen/parser";
import {
  ceilDateTime,
  floorDateTime,
} from "@/Markwhen/utilities/dateTimeUtilities";
import { DateTime } from "luxon";
import { dateRangeToString } from "@/Markwhen/utilities/dateRangeToString2";
import QuickCreateButton from "./QuickCreateButton.vue";
import { usePage } from "@/Pages/composables/usePage";
import QuickDuration from "./QuickDuration.vue";

const duration = ref<QuickDurationAmount>("1 day");

type FromNow = "today" | "tomorrow" | "next week";

const today = () => createEvent("today", duration.value);
const tomorrow = () => createEvent("tomorrow", duration.value);
const nextWeek = () => createEvent("next week", duration.value);
const yesterday = () => {
  const { codeMirror, markwhen } = usePage();
  const range = rangeFromWhenAndDuration("today", duration.value);
  codeMirror.createEvent({
    range: dateRangeToString(
      {
        fromDateTime: range.fromDateTime.minus({ days: 1 }),
        toDateTime: range.toDateTime.minus({ days: 1 }),
      },
      markwhen.markwhen.value.header.dateFormat
    ),
  });
};

const createNew = () => usePage().newEvent.prompt();

const rangeFromWhenAndDuration = (
  when: FromNow,
  duration: QuickDurationAmount
): DateRange => {
  const now = DateTime.now();
  const today = floorDateTime(now, "day");
  const nearestHour = ceilDateTime(now, "hour");
  switch (duration) {
    case "1 week":
      if (when === "today") {
        return {
          fromDateTime: today,
          toDateTime: today.plus({ days: 7 }),
        };
      } else if (when === "tomorrow") {
        const tomorrow = today.plus({ days: 1 });
        return {
          fromDateTime: tomorrow,
          toDateTime: tomorrow.plus({ days: 7 }),
        };
      } else {
        const nextWeek = today.plus({ days: 7 });
        return {
          fromDateTime: nextWeek,
          toDateTime: nextWeek.plus({ days: 7 }),
        };
      }
    case "1 day":
      if (when === "today") {
        return {
          fromDateTime: today,
          toDateTime: today.plus({ days: 1 }),
        };
      } else if (when === "tomorrow") {
        return {
          fromDateTime: today.plus({ days: 1 }),
          toDateTime: today.plus({ days: 2 }),
        };
      } else {
        return {
          fromDateTime: today.plus({ days: 7 }),
          toDateTime: today.plus({ days: 8 }),
        };
      }
    case "1 hr":
      if (when === "today") {
        return {
          fromDateTime: nearestHour,
          toDateTime: nearestHour.plus({ hours: 1 }),
        };
      }
      if (when === "tomorrow") {
        return {
          fromDateTime: nearestHour.plus({ days: 1 }),
          toDateTime: nearestHour.plus({ days: 1, hours: 1 }),
        };
      }
      return {
        fromDateTime: nearestHour.plus({ days: 7 }),
        toDateTime: nearestHour.plus({ days: 7, hours: 1 }),
      };
    case ":30":
      if (when === "today") {
        return {
          fromDateTime: nearestHour,
          toDateTime: nearestHour.plus({ minutes: 30 }),
        };
      }
      if (when === "tomorrow") {
        return {
          fromDateTime: nearestHour.plus({ days: 1 }),
          toDateTime: nearestHour.plus({ days: 1, minutes: 30 }),
        };
      }
      return {
        fromDateTime: nearestHour.plus({ days: 7 }),
        toDateTime: nearestHour.plus({ days: 7, minutes: 30 }),
      };
    case ":15":
      if (when === "today") {
        return {
          fromDateTime: nearestHour,
          toDateTime: nearestHour.plus({ minutes: 15 }),
        };
      }
      if (when === "tomorrow") {
        return {
          fromDateTime: nearestHour.plus({ days: 1 }),
          toDateTime: nearestHour.plus({ days: 1, minutes: 15 }),
        };
      }
      return {
        fromDateTime: nearestHour.plus({ days: 7 }),
        toDateTime: nearestHour.plus({ days: 7, minutes: 15 }),
      };
  }
};

const createEvent = (when: FromNow, duration: QuickDurationAmount) => {
  const range = rangeFromWhenAndDuration(when, duration);
  const { codeMirror } = usePage();
  codeMirror.createEvent({ range: dateRangeToString(range) });
};
</script>

<template>
  <div class="flex flex-col rounded-sm inline-flex group">
    <div
      class="flex flex-row items-center group-hover:text-zinc-500 dark:group-hover:text-zinc-400 gap-1 text-zinc-400"
    >
      <QuickCreateButton @click="yesterday">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="4 4 12 12"
          fill="currentColor"
          class="w-3 h-3"
        >
          <path
            d="M10.75 6.75a.75.75 0 00-1.5 0v2.5h-2.5a.75.75 0 000 1.5h2.5v2.5a.75.75 0 001.5 0v-2.5h2.5a.75.75 0 000-1.5h-2.5v-2.5z"
          ></path></svg
        >Yesterday</QuickCreateButton
      >
      <QuickCreateButton @click="today">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="4 4 12 12"
          fill="currentColor"
          class="w-3 h-3"
        >
          <path
            d="M10.75 6.75a.75.75 0 00-1.5 0v2.5h-2.5a.75.75 0 000 1.5h2.5v2.5a.75.75 0 001.5 0v-2.5h2.5a.75.75 0 000-1.5h-2.5v-2.5z"
          ></path></svg
        >Today</QuickCreateButton
      >
      <QuickCreateButton @click="tomorrow"
        ><svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="4 4 12 12"
          fill="currentColor"
          class="w-3 h-3"
        >
          <path
            d="M10.75 6.75a.75.75 0 00-1.5 0v2.5h-2.5a.75.75 0 000 1.5h2.5v2.5a.75.75 0 001.5 0v-2.5h2.5a.75.75 0 000-1.5h-2.5v-2.5z"
          ></path></svg
        >Tomorrow</QuickCreateButton
      >
      <QuickCreateButton class="h-5" @click="createNew">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="4 4 12 12"
          fill="currentColor"
          class="w-3 h-3"
        >
          <path
            d="M10.75 6.75a.75.75 0 00-1.5 0v2.5h-2.5a.75.75 0 000 1.5h2.5v2.5a.75.75 0 001.5 0v-2.5h2.5a.75.75 0 000-1.5h-2.5v-2.5z"
          ></path></svg
      ></QuickCreateButton>
    </div>
    <div class="flex flex-row text-zinc-500 dark:text-zinc-400">
      <QuickDuration v-model="duration"></QuickDuration>
    </div>
  </div>
</template>

<style scoped></style>
