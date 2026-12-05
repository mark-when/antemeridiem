<script setup lang="ts">
import type { Draft } from "@/Storage/getDrafts";
import { useStorageStore } from "@/Storage/storageStore";
import { DateTime } from "luxon";
import DraftHistoryItem from "./DraftHistoryItem.vue";
import { useDraftsStore } from "@/Storage/draftsStore";

const draftsStore = useDraftsStore();
const props = defineProps<{ days: Draft[][] }>();

const titleForGroup = (group: Draft[]) =>
  group[0].dateTime?.toLocaleString(DateTime.DATE_MED_WITH_WEEKDAY) ?? "Other";

const delDay = (group: Draft[]) => {
  for (const draft of group) {
    localStorage.removeItem(draft.key);
  }
  refresh();
};
const refresh = () => draftsStore.refreshDrafts();
</script>

<template>
  <div class="flex flex-col">
    <div class="pb-1" v-for="day in days">
      <div
        class="sticky top-0 z-10 px-2 py-1 mb-1 text-sm dark:bg-zinc-800 bg-zinc-50 flex flex-row"
      >
        <span class="text-zinc-400">{{ titleForGroup(day) }}</span>
        <button
          class="hover:underline text-xs dark:text-zinc-400 text-zinc-500 ml-auto"
          @click="delDay(day)"
        >
          Delete {{ titleForGroup(day) === "Other" ? "" : "day" }}
        </button>
      </div>
      <DraftHistoryItem
        v-for="draft in day"
        :key="`${draft.dateTime}_${draft.rawString}`"
        :draft="draft"
        @refresh="refresh"
      />
    </div>
  </div>
</template>

<style scoped></style>
