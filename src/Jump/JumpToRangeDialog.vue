<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import Dialog from "@/Dialog/Dialog.vue";
import JumpResultList from "./JumpResultList.vue";
import { isParseResult, type ParseResult } from "./jump";
import type lunr from "lunr";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import { usePage } from "@/Pages/composables/usePage";

const input = ref();
const { visualizations, eventDetail, jump } = usePage();

const rangeInput = ref<string>();
const jumpResult = jump.jumpResult;
const dialogShowing = computed({
  get() {
    return jump.showingJumpDialog.value;
  },
  set(value) {
    jump.setShowJumpDialog(value);
  },
});

watch(dialogShowing, (showing) => {
  if (showing) {
    setTimeout(() => reset(), 10);
    nextTick(() => {
      input.value?.focus();
    });
  } else {
    input.value?.blur();
  }
});
const reset = () => {
  rangeInput.value = undefined;
};

const openDetail = computed({
  get() {
    return eventDetail.shouldOpenDetailWhenJumping.value;
  },
  set(val) {
    eventDetail.setShouldOpenDetailWhenJumping(val);
  },
});

const up = (e: KeyboardEvent) => {
  if (!jumpResult.value || !jumpResult.value?.length) {
    return;
  }
  e.preventDefault();
  jump.selectPrevIndex();
};

const down = (e: KeyboardEvent) => {
  if (!jumpResult.value || !jumpResult.value?.length) {
    return;
  }
  e.preventDefault();
  jump.selectNextIndex();
};

const esc = (e: KeyboardEvent) => {
  if (rangeInput.value) {
    rangeInput.value = "";
    e.preventDefault();
    e.stopPropagation();
  }
};

watch(rangeInput, (input) => {
  jump.search(input);
});

const selectedResult = (item: ParseResult | lunr.Index.Result) => {
  if (isParseResult(item)) {
    visualizations.jumpToRange(item.dateRange);
  } else {
    const path: EventPath = JSON.parse(item.ref);
    path && visualizations.jumpToPath(path);
    if (eventDetail.shouldOpenDetailWhenJumping.value) {
      eventDetail.setDetailEventPath(path);
    }
  }
  dialogShowing.value = false;
};

const submit = () => {
  if (jump.jumpResult) {
    const selected = jump.jumpResult.value![jump.selectedIndex.value];
    jump.search();
    selectedResult(selected);
  }
};
</script>

<template>
  <Dialog v-model="dialogShowing" overflow="visible">
    <template #header>
      <div
        class="ml-mw-dialog p-mw-dialog flex flex-row items-center text-sm text-mw-text font-bold"
      >
        Jump to date or range or event
      </div></template
    >
    <form class="w-full flex px-mw-dialog pb-mw-dialog flex-col" @submit.prevent="submit">
      <div class="w-full relative">
        <input
          ref="input"
          type="text"
          placeholder="now, Oct 2022, 01-1998/2003"
          v-model="rangeInput"
          class="w-full py-1 px-2 outline-hidden rounded-t bg-mw-elevated border border-mw-border font-bold text-mw-text"
          :class="{
            'rounded-b': !jumpResult || !jumpResult.length,
          }"
          required
          @keydown.up="up"
          @keydown.down="down"
          @keydown.esc="esc"
        />
        <JumpResultList
          v-if="jumpResult"
          :jump-result="jumpResult"
          @click="selectedResult"
        />
      </div>
      <div
        class="flex flex-row justify-end text-sm font-bold text-mw-text-muted pt-1"
      >
        <!-- <div class="flex flex-row items-center mr-2">
          <input
            type="checkbox"
            id="zoom"
            class="mr-1"
            v-model="scrollAndZoom"
          />
          <label for="zoom"><div>Zoom</div></label>
        </div> -->
        <div class="flex flex-row items-center">
          <input
            type="checkbox"
            id="openDetail"
            class="mr-1"
            v-model="openDetail"
          />
          <label for="openDetail"><div>Open event details</div></label>
        </div>
      </div>
    </form>
  </Dialog>
</template>

<style scoped></style>
./jump
