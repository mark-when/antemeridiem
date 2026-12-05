<script setup lang="ts">
import { computed, ref, unref } from "vue";
import CommandBarButton from "@/Editor/CommandBar/CommandBarButton.vue";
import { usePageStore } from "@/Pages/pageStore";

const pageStore = usePageStore();
const transform = computed(() => pageStore.activePageState?.transform);

const hovering = ref(false);

const colorForTag = (path: string, tag: string) => {
  const colorMap = pageStore.activePageState?.colorMap;
  return unref(colorMap)?.[path]?.[tag.replace(/^\)/, "")];
};

const clear = () => transform.value?.clear();

const tagsFlattened = computed(() => {
  const entries = Object.entries(transform.value?.filter ?? {});
  const flattened = entries.flatMap(([path, tags]) => tags);
  return flattened;
});

const clearFilterTitle = computed(() => {
  if (transform.value?.filterUntagged) {
    if (!tagsFlattened.value.length) {
      return "Untagged";
    }
    return "Untagged + " + tagsFlattened.value.length;
  }
  if (tagsFlattened.value.length === 1) {
    return tagsFlattened.value[0];
  }
  return `${tagsFlattened.value[0]} + ${tagsFlattened.value.length - 1}`;
});

const mouseover = () => {
  hovering.value = true;
};

const mouseleave = () => {
  hovering.value = false;
};

const showFilters = () => {
  transform.value?.setFilterDialogShowing(true);
  hovering.value = false;
};

const displayTags = computed(() => {
  const tags: { name: string; color: string }[] = [];
  if (!transform.value) {
    return tags;
  }
  if (transform.value?.filterUntagged) {
    tags.push({
      name: "Untagged",
      color: "black",
    });
  }
  const filters = [...Object.entries(transform.value.filter)];
  while (tags.length < 3 && filters.length) {
    const [path, pathTags] = filters.pop()!;
    const pTags = [...pathTags];
    while (tags.length < 3 && pTags.length) {
      const f = pTags.pop()!;
      tags.push({
        name: f,
        color: `rgb(${colorForTag(path, f)})`,
      });
    }
  }
  return tags;
});
</script>

<template>
  <UTooltip arrow text="Clear filters" v-if="displayTags.length">
    <CommandBarButton
      @click="clear"
      @mouseover="mouseover"
      @mouseleave="mouseleave"
    >
      <div class="relative">
        <div
          v-for="(tag, i) in displayTags"
          class="w-4 h-4 rounded-sm absolute"
          :style="{
            backgroundColor: tag.color,
            left: `${5 * i}px`,
            zIndex: tagsFlattened.length - i,
          }"
        >
          <svg
            v-if="i === 0 && hovering"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="black"
            class="w-4 h-4 mr-1"
            stroke="black"
            stroke-width="1"
          >
            <path
              d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z"
            />
          </svg>
        </div>
        <div
          class="w-4 h-4"
          :style="{
            marginRight: `${2 + tagsFlattened.slice(0, 3).length * 5}px`,
          }"
        ></div>
      </div>
      <span class="hidden md:block" :class="hovering ? 'line-through' : ''">{{
        clearFilterTitle
      }}</span>
    </CommandBarButton>
  </UTooltip>
  <UTooltip text="Filter" arrow>
    <CommandBarButton @click="showFilters">
      <span
        ><svg
          class="h-4 w-4"
          focusable="false"
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path
            d="M4.25 5.61C6.27 8.2 10 13 10 13v6c0 .55.45 1 1 1h2c.55 0 1-.45 1-1v-6s3.72-4.8 5.74-7.39c.51-.66.04-1.61-.79-1.61H5.04c-.83 0-1.3.95-.79 1.61z"
          ></path>
        </svg>
      </span>
    </CommandBarButton>
  </UTooltip>
</template>

<style scoped></style>
