<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import Viz from "./Viz.vue";
import OverflowShadowContainer from "@/Storage/OverflowShadowContainer.vue";
import AddViewByUrl from "./AddViewByUrl.vue";
import { usePage } from "@/Pages/composables/usePage";
import { useBundledViews } from "./bundledViews";
import { getOptionalHostCatalogApi } from "@/AppServices/applicationHost";

const { visualizations, panels } = usePage();
const bundledViewsRef = useBundledViews();
const fromGithub = ref<string[]>([]);

onMounted(async () => {
  const catalogs = getOptionalHostCatalogApi();
  if (!catalogs) return;
  try {
    for (const i of await catalogs.readViewUrls()) {
      fromGithub.value.push(i);
      const index = visualizations.viewOptions.value.indexOf(i);
      if (index >= 0) {
        visualizations.viewOptions.value.splice(index, 1);
      }
    }
  } catch (e) {
    console.error(e);
  }
});

const views = computed(() => {
  const bundledUrls = new Set(bundledViewsRef.value.map((v) => v.url));
  const allViews = [
    ...fromGithub.value,
    ...visualizations.viewOptions.value,
    ...visualizations.foundScanned.value,
  ];
  const bundled = allViews.filter((url) => bundledUrls.has(url));
  const nonBundled = allViews.filter((url) => !bundledUrls.has(url));
  return [...bundled, ...nonBundled];
});

const emit = defineEmits<{ (event: "select", url: string): void }>();
const select = (url: string) => {
  emit("select", url);
};

const goToEditor = () => {
  panels.setVisibility("editor", true);
};
</script>

<template>
  <OverflowShadowContainer class="h-full">
    <div class="flex-col gap-4 p-4 pb-24">
      <div class="flex flex-col gap-4">
        <div class="flex">
          <button
            class="flex flex-row items-center gap-2 px-4 py-2 p-4 shadow-xs hover:shadow-sm dark:hover:bg-zinc-950 dark:hover:border-theme-500 dark:bg-zinc-900 dark:border-zinc-800 bg-zinc-100 hover:bg-zinc-50 hover:border-theme-800 border cursor-pointer"
            @click="goToEditor"
          >
            <svg
              data-v-e401d341=""
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-3.5 w-3.5"
            >
              <path
                d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
              ></path>
              <path d="m15 5 4 4"></path>
            </svg>
            Editor
          </button>
          <div class="flex flex-col w-full">
            <div
              class="flex-1 border-b ml-4 mr-6 border-r border-zinc-400 relative"
            >
              <div
                class="w-2 h-2 border-t border-r border-zinc-400 absolute right-[-0.5px] -top-[px]"
                style="transform: rotate(-45deg); transform-origin: top right"
              ></div>
            </div>
            <div class="flex-1"></div>
          </div>
        </div>
        <div
          class="grid grid-cols-1 @4xl:grid-cols-2 @7xl:grid-cols-3 gap-4 wrap"
        >
          <Viz v-for="v in views" :url="v" @select="select(v)" :key="v"></Viz>
          <AddViewByUrl></AddViewByUrl>
        </div>
      </div></div
  ></OverflowShadowContainer>
</template>

<style scoped></style>
