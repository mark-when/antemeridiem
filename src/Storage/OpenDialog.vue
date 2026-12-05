<script setup lang="ts">
import Dialog from "@/Dialog/Dialog.vue";
import { ref } from "vue";
import { useStorageStore } from "./storageStore";
import TabButton from "@/Dialog/TabButton.vue";
import { watch } from "vue";
import LocalFiles from "@/Menu/LocalFiles.vue";
import Tabbed from "@/Dialog/Tabbed.vue";
import { productUi } from "@/ProductPackages/productComposition";
import DraftItems from "./DraftItems.vue";
// import { useRouteWatcherStore } from "@/router/useRouteWatcherStore";

const storageStore = useStorageStore();
// const routeWatcher = useRouteWatcherStore();

const selectedIndex = ref(0);
const options = [
  ...(productUi.cloudDocuments
    ? [
        {
          title: "Shared",
          iconSvg: `<svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="1 0 26 26"
    fill="currentColor"
    class="h-4 w-4"
  >
    <path d="M 6 1 A 1 1 90 0 0 6 8 H 6 A 2 2 90 1 0 6 1 H 6 Z"></path>
    <path d="M 6 10 A 2 2 90 0 0 6 16 H 20 A 2 2 90 0 0 20 10 H 6 Z"></path>
    <path d="M 15 18 A 2 2 90 1 0 15 24 H 22 A 1 1 0 0 0 22 18 H 15 Z"></path>
  </svg>`,
          component: productUi.cloudDocuments,
          props: {
            idPrefix: "open",
          },
        },
      ]
    : []),
  {
    title: "Local History",
    iconPath:
      "M19.35 10.04C18.67 6.59 15.64 4 12 4c-1.48 0-2.85.43-4.01 1.17l1.46 1.46C10.21 6.23 11.08 6 12 6c3.04 0 5.5 2.46 5.5 5.5v.5H19c1.66 0 3 1.34 3 3 0 1.13-.64 2.11-1.56 2.62l1.45 1.45C23.16 18.16 24 16.68 24 15c0-2.64-2.05-4.78-4.65-4.96zM3 5.27l2.75 2.74C2.56 8.15 0 10.77 0 14c0 3.31 2.69 6 6 6h11.73l2 2L21 20.73 4.27 4 3 5.27zM7.73 10l8 8H6c-2.21 0-4-1.79-4-4s1.79-4 4-4h1.73z",
    component: DraftItems,
  },
  {
    title: "File",
    iconPath:
      "M8 16h8v2H8zm0-4h8v2H8zm6-10H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11z",
    component: LocalFiles,
  },
];

const shouldGoToExport = ref(false);

watch(
  () => storageStore.showingOpenDialog,
  (s) => {
    if (s) {
      shouldGoToExport.value = false;
    }
  },
);

// const loadingTimeline = computed(() => routeWatcher.watchState === "loading");
// watch(loadingTimeline, (l) => {
//   if (!l) {
//     storageStore.showingOpenDialog = false;
//   }
// });
</script>

<template>
  <Dialog
    v-model="storageStore.showingOpenDialog"
    class="lg:h-[600px] lg:w-[800px] overflow-hidden"
    ><template #header>
      <div
        class="ml-2 p-2 flex flex-row items-center dark:text-white text-zinc-800 text-sm font-bold w-full"
      >
        <span>Open</span>
      </div></template
    >
    <Tabbed>
      <template #tabs>
        <TabButton
          v-for="(option, i) in options"
          :selected="selectedIndex === i"
          @click="selectedIndex = i"
          ><svg
            class="h-4 w-4"
            focusable="false"
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="currentColor"
            tabindex="-1"
            v-if="option.iconPath"
          >
            <path :d="option.iconPath"></path>
          </svg>
          <div class="h-4 w-4" v-else v-html="option.iconSvg"></div>
          <span class="text-sm overflow-hidden text-ellipsis whitespace-pre">{{
            option.title
          }}</span></TabButton
        ></template
      >
      <template #tabContent>
        <div class="flex flex-col">
          <KeepAlive>
            <component
              :is="options[selectedIndex].component"
              v-bind="options[selectedIndex].props"
            ></component>
          </KeepAlive>
        </div>
      </template>
    </Tabbed>
  </Dialog>
</template>

<style scoped></style>
