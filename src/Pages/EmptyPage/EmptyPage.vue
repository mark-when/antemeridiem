<script setup lang="ts">
import { productName, productUi } from "@/ProductPackages/productComposition";
import Links from "./Links.vue";
import { onMounted, ref } from "vue";
import { usePageStore } from "../pageStore";
import LogoFlat from "@/LogoFlat.vue";
import { useStartingText } from "@/Storage/startingText";
import { useDraftsStore } from "@/Storage/draftsStore";
import { getOptionalApplicationSessionApi } from "@/AppServices/applicationHost";
import { useSettingsStore } from "@/Settings/settingsStore";
import OverflowShadowContainer from "@/Storage/OverflowShadowContainer.vue";
import { DraftStorage } from "@/Storage/Storager";
import { saveDocumentText } from "@/Documents/documentApiForStorage";
import { PendingPage } from "@/Pages/src/Page";
import { PanelEditor, PanelVisualization } from "@/Panels/panelStore";
import { randomName } from "../randomName";
import FileIcon from "@/Menu/Account/Tree/FileIcon.vue";
import { DateTime } from "luxon";
import { hostedServicesEnabled } from "@/ProductPackages/productProfile";

const pageStore = usePageStore();
const draftsStore = useDraftsStore();
const session = getOptionalApplicationSessionApi();
const settingsStore = useSettingsStore();
const startingText = useStartingText();

const createNew = () => {
  const name = `${randomName()}.mw`;
  const storage = new DraftStorage({
    name,
    startingText: `title: My markwhen document\n\n${DateTime.now().toISODate()}: Making a timeline`,
    lastUsedKey: undefined,
  });
  const pending = new PendingPage(name, {
    type: "draft",
    loader: () => ({ ok: storage }),
    fileType: "markwhen",
  });
  pageStore.replaceActivePage(pending);
};

const createNewMarkdown = () => {
  const name = `${randomName()}.md`;
  const storage = new DraftStorage({
    name,
    startingText: "",
    lastUsedKey: undefined,
    fileType: "markdown",
  });
  const pending = new PendingPage(name, {
    type: "draft",
    loader: () => ({ ok: storage }),
    fileType: "markdown",
  });
  pageStore.replaceActivePage(pending);
};

const showShare = ref(false);

const goToAccountSettings = () => {
  session?.requestSignIn();
};

onMounted(() => {
  // @ts-ignore
  window.remarking?.scan();
});

const shouldShowPaywall = () => {
  return !!draftsStore.getMostRecentDraft();
};

const openExampleAcrossPanes = async () => {
  const name = randomName();
  const text = startingText.get();
  const storage = new DraftStorage({
    name,
    startingText: text,
    lastUsedKey: undefined,
  });
  const pending = new PendingPage(name, {
    type: "draft",
    loader: () => ({ ok: storage }),
  });
  pageStore.openAcrossTwoPanes(pending, {
    primary: PanelEditor,
    secondary: PanelVisualization,
  });
  await saveDocumentText(storage, text);
  draftsStore.refreshDrafts();
};
</script>

<template>
  <OverflowShadowContainer
    class="overflow-hidden rounded-lg shadow-xs dark:bg-zinc-800 bg-white h-full"
  >
    <div class="w-full h-full @container dark:border-zinc-600">
      <div
        class="mx-auto px-2 py-24 gap-4 flex flex-col"
        style="width: min(768px, 100%)"
      >
        <div class="flex flex-col gap-1 mx-4">
          <div class="flex flex-row items-end gap-2">
            <LogoFlat
              class="text-zinc-200 p-px h-8 w-8 dark:text-zinc-700"
            ></LogoFlat>
            <h1 class="text-4xl font-black text-zinc-200 dark:text-zinc-700">
              {{ productName }}
            </h1>
            <div class="flex"></div>
          </div>
        </div>
        <div
          class="flex flex-row gap-2 pl-4 overflow-scroll noScrollBar shrink-0"
        >
          <button
            v-if="productUi.signInDialog && !session?.isSignedIn()"
            class="px-4 py-2 border font-medium font-sans shrink-0 text-sm dark:border-theme-600 dark:bg-theme-700 bg-theme-400 border-theme-300 text-zinc-100 flex flex-row items-center gap-2 dark:disabled:text-zinc-500 disabled:text-zinc-400"
            @click="goToAccountSettings"
          >
            Sign in
          </button>
          <!-- <button
            class="px-4 py-2 border font-medium font-sans shrink-0 text-sm dark:border-zinc-600 flex flex-row items-center gap-2 dark:disabled:text-zinc-500 disabled:text-zinc-400"
            @click="newShared"
            :disabled="!canShare"
          >
            <svg
              class="w-5 h-5"
              focusable="false"
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path
                d="M 16 11 C 17.66 11 18.99 9.66 18.99 8 S 17.66 5 16 5 C 14.34 5 13 6.34 13 8 S 14.34 11 16 11 Z"
              ></path>
              <path
                d="M 8 11 C 9.66 11 10.99 9.66 10.99 8 S 9.66 5 8 5 C 6.34 5 5 6.34 5 8 S 6.34 11 8 11 Z"
              ></path>
              <path
                d="M 8 13 C 5.67 13 1 14.17 1 16.5 V 19 H 15 V 16.5 C 15 14.17 10.33 13 8 13 Z"
              ></path>
              <path
                d="M 16 13 C 15.71 13 15.38 13.02 15.03 13.05 C 16.19 13.89 17 15.02 17 16.5 V 19 H 23 V 16.5 C 23 14.17 18.33 13 16 13 Z"
              ></path></svg
            >New shared
          </button> -->
          <button
            class="px-4 py-2 border font-medium font-sans shrink-0 text-sm dark:border-zinc-600 flex flex-row items-center gap-2 dark:disabled:text-zinc-500 disabled:text-zinc-400 dark:hover:bg-zinc-700/50 hover:bg-zinc-50"
            @click="createNew"
          >
            <FileIcon file-type=".mw" />New .mw
          </button>
          <button
            class="px-4 py-2 border font-medium font-sans shrink-0 text-sm dark:border-zinc-600 flex flex-row items-center gap-2 dark:disabled:text-zinc-500 disabled:text-zinc-400 dark:hover:bg-zinc-700/50 hover:bg-zinc-50"
            @click="createNewMarkdown"
          >
            <FileIcon file-type=".md" />
            New .md
          </button>
          <!-- <LoadFromUrl></LoadFromUrl> -->
        </div>
        <div
          class="flex flex-row gap-2 pl-4 overflow-scroll noScrollBar border-t border-zinc-100 dark:border-zinc-700 pt-4 shrink-0"
        >
          <Links />
        </div>
        <div class="pl-4 flex flex-row overflow-scroll noScrollBar shrink-0">
          <button
            @click="openExampleAcrossPanes"
            class="px-4 py-2 border font-medium font-sans shrink-0 text-sm dark:border-zinc-600 flex flex-row items-center gap-2 dark:disabled:text-zinc-500 disabled:text-zinc-400 dark:hover:bg-zinc-700/50 hover:bg-zinc-50"
          >
            <img src="/images/example.png" height="867" width="192" />
            <p>View an example timeline</p>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="w-5 h-5"
              width="40"
              height="40"
              viewBox="0 0 24 24"
              stroke-width="3"
              stroke="currentColor"
              fill="none"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
              <path d="M5 12l14 0"></path>
              <path d="M13 18l6 -6"></path>
              <path d="M13 6l6 6"></path>
            </svg>
          </button>
        </div>
        <div
          v-if="hostedServicesEnabled && settingsStore.showMarkwhenUpdates"
          class="pt-4 remarking-embed grow pr-4 border-t border-zinc-100 dark:border-zinc-700"
        >
          <div class="flex flex-row-items-center">
            <p class="px-4 text-sm items-center font-medium text-zinc-400">
              The latest about markwhen, written in markwhen, via
              <a href="https://remark.ing" class="underline">remark.ing</a>:
            </p>
            <button
              class="pointer-events-auto ml-auto flex items-center justify-center text-stone-500"
              @click="settingsStore.showMarkwhenUpdates = false"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  data-v-f6d6ffe5=""
                  data-v-30913dd0=""
                  fill-rule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clip-rule="evenodd"
                ></path>
              </svg>
            </button>
          </div>
          <blockquote data-remarking-uri="/markwhen"></blockquote>
        </div>
      </div>
      <component
        :is="productUi.shareDialog"
        v-if="productUi.shareDialog"
        v-model="showShare"
        :is-new="true"
      />
    </div>
  </OverflowShadowContainer>
</template>

<style></style>
