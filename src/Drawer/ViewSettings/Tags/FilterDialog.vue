<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import Dialog from "@/Dialog/Dialog.vue";
import TagRow from "./TagRow.vue";
import { usePage } from "@/Pages/composables/usePage";

const { transform, tags } = usePage();

const dialogShowing = computed({
  get() {
    return transform.filterDialogShowing.value;
  },
  set(val: boolean) {
    transform.setFilterDialogShowing(val);
  },
});

const filterText = ref("");
const input = ref();
const tagsFilteredViaSearch = computed<[string, string[]][]>(() =>
  Object.entries(tags.value).flatMap(([path, tags]) => {
    const included = [];
    for (const t of Object.keys(tags)) {
      if (t.toLowerCase().includes(filterText.value.toLowerCase())) {
        included.push(t);
      }
    }
    if (included.length) {
      return [[path, included]];
    }
    return [];
  })
);
const filterTag = (path: string, tag: string) => {
  transform.filterTag(path, tag);
};
const filterUntagged = computed({
  get: () => transform.filterUntagged.value,
  set: transform.toggleFilterUntagged,
});
const clearFilters = () => {
  transform.clear();
  dialogShowing.value = false;
};
const reset = () => {
  filterText.value = "";
};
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
</script>

<template>
  <Dialog v-model="dialogShowing" overflow="scroll">
    <template #header>
      <div
        class="ml-2 p-2 flex flex-row items-center dark:text-white text-zinc-800 font-bold text-sm"
      >
        Filter tags
      </div></template
    >
    <div class="flex flex-col dark:text-white text-zinc-800 gap-1 mb-2">
      <input
        ref="input"
        type="text"
        placeholder="Search"
        v-model="filterText"
        class="py-1 px-2 mx-2 outline-hidden rounded-sm dark:bg-zinc-700 font-bold dark:text-white bg-white"
      />
      <button
        class="mx-2 p-1 text-sm lg:text-base rounded-sm hover:bg-zinc-200 transition dark:border-zinc-900 dark:hover:bg-zinc-900 dark:hover:text-zinc-100 flex flex-row shrink-0 items-center tagButton font-bold print-hidden"
        @click="clearFilters"
      >
        <span
          ><svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            class="w-4 h-4"
          >
            <path
              fill-rule="evenodd"
              d="M5.965 4.904l9.131 9.131a6.5 6.5 0 00-9.131-9.131zm8.07 10.192L4.904 5.965a6.5 6.5 0 009.131 9.131zM4.343 4.343a8 8 0 1111.314 11.314A8 8 0 014.343 4.343z"
              clip-rule="evenodd"
            />
          </svg>
        </span>
        <span class="ml-2">Clear filters</span>
      </button>
      <button
        :class="{
          'dark:border-zinc-100 border-zinc-900': filterUntagged,
          'border-transparent': !filterUntagged,
        }"
        class="mx-2 p-1 text-sm lg:text-base rounded-sm border bg-white hover:bg-zinc-100 transition dark:hover:bg-zinc-900 dark:bg-zinc-800 dark:hover:text-zinc-100 flex flex-row shrink-0 items-center tagButton font-bold print-hidden"
        @click="filterUntagged = !filterUntagged"
      >
        <div
          class="h-4 w-4 rounded-sm border-2 border-dotted"
          :class="{
            'border-zinc-900 dark:border-zinc-100': filterUntagged,
            'border-zinc-400 dark:border-zinc-400': !filterUntagged,
          }"
        ></div>
        <span class="ml-2">Untagged</span>
      </button>
      <div
        class="flex flex-col gap-1"
        v-for="[path, tags] in tagsFilteredViaSearch"
      >
        <div
          class="text-sm font-bold px-3 mt-1 text-zinc-400"
          v-if="path !== 'default'"
        >
          {{ path }}
        </div>
        <tag-row
          v-for="tag in tags"
          :key="tag"
          :tag="tag"
          :muted="false"
          :path="path"
          @click="filterTag(path, tag)"
          :selected="transform.filter[path].includes(tag)"
        ></tag-row>
      </div>
    </div>
  </Dialog>
</template>

<style scoped></style>
