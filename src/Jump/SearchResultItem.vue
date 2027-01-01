<script setup lang="ts">
import { Event, EventGroup } from "@markwhen/parser";
import type lunr from "lunr";
import { computed } from "vue";
import { toInnerHtml } from "@/Markwhen/utilities/innerHtml";
import { usePage } from "@/Pages/composables/usePage";

const props = defineProps<{
  searchResult: lunr.Index.Result;
  selected?: boolean;
  last: boolean;
}>();

const { eventFinder } = usePage()

const matchedEventOrGroup = eventFinder(JSON.parse(props.searchResult.ref));

const event = computed(
  () => matchedEventOrGroup.value instanceof Event && matchedEventOrGroup.value
);
const group = computed(() => matchedEventOrGroup.value as EventGroup);
</script>

<template>
  <button
    class="px-2 font-bold py-1 flex items-start"
    :class="{
      'bg-mw-accent text-mw-text-on-accent': selected,
      'rounded-b': last,
    }"
  >
    <div
      class="font-bold"
      v-if="event"
      v-html="toInnerHtml(event.firstLine.restTrimmed)"
    ></div>
    <div
      class=""
      v-else-if="group"
      v-html="
        group.title
          ? toInnerHtml(group.title)
          : group.style === 'group'
          ? '(Group)'
          : '(Section)'
      "
    ></div>
  </button>
</template>

<style scoped></style>
