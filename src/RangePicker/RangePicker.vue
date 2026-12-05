<script setup lang="ts">
import { toDateRangeIso, type DateRange } from "@markwhen/parser";
import { VueDatePicker as DatePicker } from "@vuepic/vue-datepicker";
import "@vuepic/vue-datepicker/dist/main.css";
import { computed, ref } from "vue";
import { DateTime } from "luxon";
import { useSettingsStore } from "@/Settings/settingsStore";
import { dateRangeToString } from "@/Markwhen/utilities/dateRangeToString2";

const props = defineProps<{ modelValue: DateRange }>();

const emit = defineEmits<{
  (event: "isOpen", open: boolean): void;
  (event: "update:modelValue", dateRange: DateRange): void;
}>();

const rangeValue = computed({
  get: () => {
    const { fromDateTimeIso, toDateTimeIso } = toDateRangeIso(props.modelValue);
    return [fromDateTimeIso, toDateTimeIso];
  },
  set: (v) => {
    if (Array.isArray(v)) {
      const asDates = v as unknown as [Date, Date];
      emit("update:modelValue", dateOrDateArrayToDateRange(asDates));
    } else {
      // Is singular date
      const asDate = v as unknown as Date;
      emit("update:modelValue", dateOrDateArrayToDateRange([asDate, asDate]));
    }
  },
});

const dateOrDateArrayToDateRange = (range: Date | [Date] | [Date, Date]) => {
  let array: [Date, Date];
  if (Array.isArray(range)) {
    if (range.length === 2) {
      array = range;
    } else {
      array = [range[0], range[0]];
    }
  } else {
    array = [range, range];
  }
  return {
    fromDateTime: DateTime.fromJSDate(array[0]),
    toDateTime: DateTime.fromJSDate(array[1]),
  };
};

const previewFormat = (dateOrRange: Date | [Date, Date]) => {
  const dateRange = dateOrDateArrayToDateRange(
    Array.isArray(dateOrRange) ? dateOrRange : [dateOrRange, dateOrRange]
  );
  const s = dateRangeToString(dateRange);
  return s;
};

const appSettingsStore = useSettingsStore();
const dp = ref<typeof DatePicker>();
const p = (b: HTMLElement | undefined) => {
  return {
    top: "1px",
    left: `${b!.clientWidth / 2}px`,
    transform: "translateX(-50%)",
  };
};

const dark = computed(() => appSettingsStore.inferredDarkMode);

const select = () => {
  dp.value?.selectDate();
};
</script>

<template>
  <DatePicker
    ref="dp"
    v-model="rangeValue"
    class="rangePicker mb-1"
    :dark="dark"
    model-auto
    partial-range
    week-start="0"
    :clearable="false"
    range
    :format="previewFormat"
    @open="$emit('isOpen', true)"
    @closed="$emit('isOpen', false)"
    ><template #action-select>
      <button
        class="ml-auto rounded-sm px-2 dark:bg-theme-200 bg-theme-100 text-theme-800 font-bold flex flex-row items-center justify-center"
        role="submit"
        @click="select"
      >
        Select
      </button></template
    ></DatePicker
  >
</template>

<style>
@reference "../index.css";

* {
  --dp-menu-border-color: var(--color-zinc-300);
  --dp-background-color: var(--color-zinc-50);
  --dp-hover-color: var(--color-zinc-200);
}
.dark * {
  --dp-menu-border-color: var(--color-zinc-800);
  --dp-background-color: var(--color-zinc-800);
  --dp-hover-color: var(--color-zinc-600);
}
#rangePickerPlacement .dp__theme_dark {
  --dp-background-color: var(--color-zinc-900);
  --dp-border-color: transparent;
  --dp-menu-border-color: transparent;
  --dp-hover-color: var(--color-zinc-700);
}

.dp__theme_dark {
  --dp-background-color: var(--color-zinc-700);
  --dp-border-color: transparent;
  --dp-border-color-hover: transparent;
  --dp-menu-border-color: transparent;
  --dp-hover-color: var(--color-zinc-700);
  --dp-success-color: var(--color-theme-200);
  --dp-primary-color: var(--color-theme-600);
  --dp-icon-color: var(--color-zinc-400);
}
.dp__theme_light {
  --dp-border-color: transparent;
  --dp-border-color-hover: transparent;
  --dp-icon-color: var(--color-zinc-400);
  --dp-background-color: var(--color-white);
}

.dp__menu {
  border-width: 2px !important;
  font-family: inherit;
  @apply shadow rounded border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800;
}

.dp__input {
  @apply font-bold font-mono text-sm bg-white dark:bg-zinc-800;
}

.dp__month_year_wrap {
  @apply font-bold;
}
</style>
