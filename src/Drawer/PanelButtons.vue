<script setup lang="ts">
import { unref, computed, ref } from "vue";
import { usePageStore } from "@/Pages/pageStore";
import { useGoToMenuItem } from "@/Menu/composables/useGoToMenuItem";
import PanelButton from "./PanelButton.vue";
import VisualizationPanelButton from "./VisualizationPanelButton.vue";
import { PendingPage, type SomePage } from "@/Pages/src/Page";
import {
  DraftStorage,
  FileHandleStorage,
  FileStorage,
  NativeFileStorage,
} from "@/Storage/Storager";
import FileIcon from "./PageButtons/FileIcon.vue";

const pageStore = usePageStore();
const { toggleEditor } = useGoToMenuItem();

const editorVisible = computed(
  // @ts-ignore
  () => pageStore.activePageState?.panels.editorPanelState.visible
);
const vizVisible = computed(
  () =>
    unref(pageStore.activePageState?.panels.visualizationPanelState)?.visible
);

const isEmptyPage = computed(() => {
  const isEmpty = pageStore.activePage instanceof PendingPage;
  return isEmpty;
});
const showingDrawer = ref(false);

const pageName = (page: SomePage) => {
  if (page instanceof PendingPage) {
    return (page as PendingPage).name;
  }
  if (page.storage instanceof DraftStorage) {
    return page.storage.name;
  }
  if (page.storage.providerMetadata) {
    return page.storage.providerMetadata.name;
  }
  if (page.storage instanceof FileStorage) {
    return page.storage.name;
  }
  if (page.storage instanceof FileHandleStorage) {
    return page.storage.fileHandle.name;
  }
  if (page.storage instanceof NativeFileStorage) {
    return page.storage.name;
  }
  return "Unknown";
};
const openPage = (page: SomePage) => {
  pageStore.setActivePage(page.id);
  showingDrawer.value = false;
};
const newPage = () => {
  pageStore.newEmptyPage();
  showingDrawer.value = false;
};
const closePage = (pageId: number) => {
  pageStore.closePage(pageId);
};
</script>

<template>
  <div
    class="shrink-0 flex md:hidden items-center flex-row pl-2 lg:pr-0 pr-2 justify-center grow dark:border-zinc-700"
  >
    <div class="flex items-center flex-row gap-1 grow justify-evenly">
      <PanelButton
        @click="toggleEditor"
        shortcut="e"
        :selected="!!editorVisible"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="-1 -1 26 26"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-6 w-6 lg:w-5 lg:h-5 shrink-0"
        >
          <path
            d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
          />
          <path d="m15 5 4 4" />
        </svg>
      </PanelButton>
      <VisualizationPanelButton></VisualizationPanelButton>
      <div class="flex md:hidden ml-1 items-center justify-center">
        <UDrawer v-model:open="showingDrawer">
          <button
            @click="showingDrawer = true"
            class="dark:text-zinc-300 text-zinc-600 h-7 w-8 p-0 inline-flex items-center justify-center rounded-sm border-2 border-zinc-600/50 dark:border-zinc-300/50"
          >
            <span class="h-5 w-5 font-bold">{{
              pageStore.allPagesOrdered.length
            }}</span>
          </button>
          <template #content>
            <div class="flex flex-col safeBottomPadding">
              <button
                class="py-3 px-4 flex text-sm font-medium items-center gap-2 m-2 rounded-lg"
                @click="newPage()"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="4 4 12 12"
                  fill="currentColor"
                  class="w-3 h-3"
                >
                  <path
                    d="M10.75 6.75a.75.75 0 00-1.5 0v2.5h-2.5a.75.75 0 000 1.5h2.5v2.5a.75.75 0 001.5 0v-2.5h2.5a.75.75 0 000-1.5h-2.5v-2.5z"
                  ></path></svg
                >New page
              </button>
              <div class="flex flex-col gap-2 mb-2">
                <div
                  class="flex flex-row mx-2 bg-zinc-100 rounded-lg dark:bg-zinc-700 border-2"
                  :class="
                    pageStore.activePageId === page.id
                      ? 'border-zinc-400'
                      : 'border-transparent'
                  "
                  v-for="page in pageStore.allPagesOrdered"
                >
                  <button
                    class="grow py-3 px-4 flex text-sm font-medium items-center gap-2 rounded-lg"
                    @click="openPage(page)"
                  >
                    <FileIcon
                      class="h-3 w-3"
                      :type="page.storage?.type"
                    ></FileIcon>
                    {{ pageName(page) }}
                  </button>
                  <button
                    class="px-3 bg-zinc-100 rounded-lg dark:bg-zinc-700"
                    @click="closePage(page.id)"
                  >
                    <svg
                      data-v-de90937c=""
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-4 w-4"
                      viewBox="-1 -1 22 22"
                      fill="currentColor"
                      stroke="currentColor"
                      stroke-width="0.5"
                    >
                      <path
                        data-v-de90937c=""
                        fill-rule="evenodd"
                        d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                        clip-rule="evenodd"
                      ></path>
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </template>
        </UDrawer>
      </div>
    </div>
  </div>
</template>

<style scoped></style>
