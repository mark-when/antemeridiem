<script setup lang="ts">
import { productName, productUi } from "@/ProductPackages/productComposition";
import Links from "./Links.vue";
import { ref } from "vue";
import { usePageStore } from "../pageStore";
import LogoFlat from "@/LogoFlat.vue";
import { useStartingText } from "@/Storage/startingText";
import { useDraftsStore } from "@/Storage/draftsStore";
import { getOptionalApplicationSessionApi } from "@/AppServices/applicationHost";
import OverflowShadowContainer from "@/Storage/OverflowShadowContainer.vue";
import { DraftStorage } from "@/Storage/Storager";
import { saveDocumentText } from "@/Documents/documentApiForStorage";
import { PendingPage } from "@/Pages/src/Page";
import { PanelEditor, PanelVisualization } from "@/Panels/panelStore";
import { randomName } from "../randomName";
import FileIcon from "@/Menu/Account/Tree/FileIcon.vue";
import { DateTime } from "luxon";

const pageStore = usePageStore();
const draftsStore = useDraftsStore();
const session = getOptionalApplicationSessionApi();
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
    class="overflow-hidden rounded-lg shadow-xs bg-mw-primary h-full"
  >
    <div class="w-full h-full @container border-mw-border">
      <div
        class="mx-auto px-2 py-24 gap-4 flex flex-col"
        style="width: min(768px, 100%)"
      >
        <div class="flex flex-col gap-1 mx-4">
          <div class="flex flex-row items-end gap-2">
            <LogoFlat
              class="text-mw-border-strong p-px h-8 w-8"
            ></LogoFlat>
            <h1 class="text-4xl font-black text-mw-border-strong">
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
            class="px-4 py-2 border font-medium font-sans shrink-0 text-sm border-mw-accent-border bg-mw-accent hover:bg-mw-accent-hover text-mw-text-on-accent flex flex-row items-center gap-2 disabled:text-mw-text-muted/60"
            @click="goToAccountSettings"
          >
            Sign in
          </button>
          <button
            class="px-4 py-2 border font-medium font-sans shrink-0 text-sm border-mw-border flex flex-row items-center gap-2 disabled:text-mw-text-muted/60 hover:bg-mw-hover"
            @click="createNew"
          >
            <FileIcon file-type=".mw" />New .mw
          </button>
          <button
            class="px-4 py-2 border font-medium font-sans shrink-0 text-sm border-mw-border flex flex-row items-center gap-2 disabled:text-mw-text-muted/60 hover:bg-mw-hover"
            @click="createNewMarkdown"
          >
            <FileIcon file-type=".md" />
            New .md
          </button>
          <!-- <LoadFromUrl></LoadFromUrl> -->
        </div>
        <div
          class="flex flex-row gap-2 pl-4 overflow-scroll noScrollBar border-t border-mw-border-subtle pt-4 shrink-0"
        >
          <Links />
        </div>
        <div class="pl-4 flex flex-row overflow-scroll noScrollBar shrink-0">
          <button
            @click="openExampleAcrossPanes"
            class="px-4 py-2 border font-medium font-sans shrink-0 text-sm border-mw-border flex flex-row items-center gap-2 disabled:text-mw-text-muted/60 hover:bg-mw-hover"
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
        <component
          :is="productUi.emptyPageFooter"
          v-if="productUi.emptyPageFooter"
        />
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
