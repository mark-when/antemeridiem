<script setup lang="ts">
import {
  isEvent,
  type Eventy,
} from "@markwhen/parser";
import type lunr from "lunr";
import { type JumpResults, isParseResult, type ParseResult } from "./jump";
import JumpResultListItem from "./JumpResultListItem.vue";
import { toInnerHtml } from "@/Markwhen/utilities/innerHtml";
import JumpResultListItemMeta from "./JumpResultListItemMeta.vue";
import { ref, watch } from "vue";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import { useDateRangeString } from "./dateRangeString";
import { usePage } from "@/Pages/composables/usePage";

defineProps<{ jumpResult: JumpResults }>();
const emit = defineEmits<{
  (event: "click", item: ParseResult | lunr.Index.Result): void;
}>();
const dateRangeString = useDateRangeString();

const list = ref();

const { eventFinder, jump } = usePage();

const matchedEventOrGroup: (sr: lunr.Index.Result) => Eventy | undefined = (
  sr: lunr.Index.Result
) => eventFinder(JSON.parse(sr.ref) as EventPath).value;

const titleForListItem = (item: ParseResult | lunr.Index.Result) => {
  if (isParseResult(item)) {
    return dateRangeString(item);
  } else {
    const node = matchedEventOrGroup(item);
    if (node && isEvent(node)) {
      return toInnerHtml((node).firstLine.restTrimmed);
    } else if (!!node) {
      return (
        (node.title
          ? toInnerHtml(node.title)
          : node.style === "group"
          ? "(Group)"
          : "(Section)") + ` (${node.children.length})`
      );
    } else {
      return "";
    }
  }
};

watch(jump.selectedIndex,
  (index, prev) => {
    const el = document.getElementById(`listResult_${index}`);
    // @ts-ignore
    el?.scrollIntoViewIfNeeded(false);
  }
);
</script>

<template>
  <div
    ref="list"
    v-if="jumpResult.length"
    class="absolute left-0 right-0 bg-mw-elevated text-mw-text border border-mw-border rounded-b shadow-lg flex flex-col overflow-y-scroll overflow-x-auto"
    style="top: 100%; max-height: 700%"
  >
    <JumpResultListItem
      :id="`listResult_${index}`"
      v-for="(searchResult, index) in jumpResult"
      :selected="jump.selectedIndex.value === index"
      :last="index === jumpResult.length - 1"
      @click="emit('click', searchResult)"
    >
      <div v-html="titleForListItem(searchResult)"></div>
      <template #right v-if="jump.selectedIndex.value === index">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-5 w-5"
          width="40"
          height="40"
          viewBox="0 0 24 24"
          stroke-width="2"
          stroke="currentColor"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
          <path d="M12 16l4 -4l-4 -4"></path>
          <path d="M8 12h8"></path>
          <path
            d="M4 17.333v-10.666a2.667 2.667 0 0 1 2.667 -2.667h10.666a2.667 2.667 0 0 1 2.667 2.667v10.666a2.667 2.667 0 0 1 -2.667 2.667h-10.666a2.667 2.667 0 0 1 -2.667 -2.667z"
          ></path></svg
      ></template>
      <JumpResultListItemMeta
        #bottom
        path="default"
        v-if="!isParseResult(searchResult)"
        :node="matchedEventOrGroup(searchResult)!"
      ></JumpResultListItemMeta>
    </JumpResultListItem>
  </div>
</template>

<style scoped></style>
./jump
