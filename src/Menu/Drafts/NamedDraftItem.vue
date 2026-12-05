<script setup lang="ts">
import type { Draft } from "@/Storage/getDrafts";
import { computed, ref } from "vue";
import { parse } from "@markwhen/parser";
import DraftHistory from "./DraftHistory.vue";
import Dialog from "@/Dialog/Dialog.vue";
import { useRouter } from "vue-router";
import { useDraftsStore } from "@/Storage/draftsStore";
import { PendingPage } from "@/Pages/src/Page";
import { usePageStore } from "@/Pages/pageStore";
import { DraftStorage } from "@/Storage/Storager";
import { useStorageStore } from "@/Storage/storageStore";
import StorageButton from "@/Sidebar/StorageButton.vue";
import ContextMenu from "@/ContextMenu/ContextMenu.vue";
import MenuSpacer from "@/Editor/CodeMirror/NodeOptionsMenu/MenuSpacer.vue";
import MenuOption from "@/ContextMenu/MenuOption.vue";
import { useNativeContextMenu } from "@/ContextMenu/useNativeContextMenu";

const draftsStore = useDraftsStore();
const props = defineProps<{
  days: Draft[][];
  active: boolean;
  secondary: boolean;
}>();
const expanded = ref(false);
const router = useRouter();
const pageStore = usePageStore();
const storageStore = useStorageStore();
const { showNativeContextMenu } = useNativeContextMenu();

const name = computed(() => {
  const draft = props.days[0][0];
  if (draft.name) {
    if (draft.name === "__draft") {
      return "Draft";
    }
    return draft.name;
  }
  return "Other";
});
const dialogOpen = ref(false);

const getPageStorage = () => {
  const { name, key, rawString } = props.days[0][0];
  return {
    type: "draft" as const,
    loader: () => ({
      ok: new DraftStorage({
        name: name,
        lastUsedKey: key,
        startingText: rawString,
      }),
    }),
  };
};

const openInNewTab = () => {
  storageStore.showingOpenDialog = false;
  const s = getPageStorage();
  const newPage = new PendingPage(props.days[0][0].name || "Draft", s);
  pageStore.addPage(newPage, true);
  showingContextMenu.value = false;
};

const open = () => {
  storageStore.showingOpenDialog = false;
  const s = getPageStorage();
  if (
    pageStore.activePage instanceof PendingPage &&
    !pageStore.activePage.storage
  ) {
    pageStore.activePage.setStorage(s);
    pageStore.load(pageStore.activePage);
  } else {
    const newPage = new PendingPage(props.days[0][0].name || "Draft", s);
    pageStore.addPage(newPage);
  }
  showingContextMenu.value = false;
};
const del = () => {
  if (confirm(`Delete ${name.value}?`)) {
    for (const group of props.days) {
      for (const item of group) {
        localStorage.removeItem(item.key);
      }
    }
    draftsStore.refreshDrafts();
  }
  showingContextMenu.value = false;
};
const history = () => {
  dialogOpen.value = true;
  showingContextMenu.value = false;
};

const urlToReload = computed(() => {
  if (name.value.startsWith("[Local copy] ")) {
    const restOfName = name.value.substring("[Local copy] ".length);
    try {
      const url = new URL(restOfName);
      return url.toString();
    } catch {}
    if (restOfName.startsWith("/")) {
      return restOfName;
    }
  }
});

const reload = () => {
  router.push(`#from=${urlToReload.value}`);
};

const close = () => {
  dialogOpen.value = false;
};

const contextMenuPosition = ref({ x: 0, y: 0 });
const showingContextMenu = ref(false);
const contextmenu = (e: MouseEvent) => {
  if (
    showNativeContextMenu(e, [
      { label: "Open", action: open },
      { label: "Open in new tab", action: openInNewTab },
      { label: "", type: "separator" },
      { label: "History", action: history },
      { label: "", type: "separator" },
      { label: "Delete", action: del },
    ])
  ) {
    return;
  }

  contextMenuPosition.value = {
    x: e.clientX,
    y: e.clientY,
  };
  showingContextMenu.value = true;
};
</script>

<template>
  <StorageButton
    :active="active"
    :secondary="secondary"
    @click="open"
    @click.middle="openInNewTab"
    @contextmenu.prevent="contextmenu"
  >
    <svg
      class="h-3 w-3 shrink-0"
      focusable="false"
      aria-hidden="true"
      viewBox="-1 -1 26 26"
      fill="currentColor"
      tabindex="-1"
      stroke-width="1"
      stroke="currentColor"
    >
      <path
        d="M19.35 10.04C18.67 6.59 15.64 4 12 4c-1.48 0-2.85.43-4.01 1.17l1.46 1.46C10.21 6.23 11.08 6 12 6c3.04 0 5.5 2.46 5.5 5.5v.5H19c1.66 0 3 1.34 3 3 0 1.13-.64 2.11-1.56 2.62l1.45 1.45C23.16 18.16 24 16.68 24 15c0-2.64-2.05-4.78-4.65-4.96zM3 5.27l2.75 2.74C2.56 8.15 0 10.77 0 14c0 3.31 2.69 6 6 6h11.73l2 2L21 20.73 4.27 4 3 5.27zM7.73 10l8 8H6c-2.21 0-4-1.79-4-4s1.79-4 4-4h1.73z"
      ></path></svg
    ><span class="timelineItemName">{{ name }}</span>
  </StorageButton>
  <ContextMenu v-model="showingContextMenu" :position="contextMenuPosition">
    <MenuOption @click.stop="open"
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        class="h-4 w-4"
        width="40"
        height="40"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
        <path
          d="M5 19l2.757 -7.351a1 1 0 0 1 .936 -.649h12.307a1 1 0 0 1 .986 1.164l-.996 5.211a2 2 0 0 1 -1.964 1.625h-14.026a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2h4l3 3h7a2 2 0 0 1 2 2v2"
        ></path></svg
      >Open</MenuOption
    >
    <MenuOption @click.stop="openInNewTab"
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="4 4 12 12"
        fill="currentColor"
        class="w-4 h-4"
      >
        <path
          d="M10.75 6.75a.75.75 0 00-1.5 0v2.5h-2.5a.75.75 0 000 1.5h2.5v2.5a.75.75 0 001.5 0v-2.5h2.5a.75.75 0 000-1.5h-2.5v-2.5z"
        ></path></svg
      >Open in new tab</MenuOption
    >
    <MenuSpacer></MenuSpacer>
    <MenuOption @click.stop="history"
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        class="h-4 w-4"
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
        <path d="M12 8l0 4l2 2"></path>
        <path d="M3.05 11a9 9 0 1 1 .5 4m-.5 5v-5h5"></path></svg
      >History</MenuOption
    >
    <MenuSpacer></MenuSpacer>
    <MenuOption @click.stop="del"
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        class="h-4 w-4"
        width="40"
        height="40"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
        <path d="M4 7h16"></path>
        <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"></path>
        <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"></path>
        <path d="M10 12l4 4m0 -4l-4 4"></path></svg
      >Delete</MenuOption
    ></ContextMenu
  >
  <Dialog v-model="dialogOpen">
    <template #header>
      <div
        class="p-2 flex flex-row items-center dark:text-white text-zinc-800 overflow-hidden"
        style="max-width: 500px"
      >
        <span
          style="text-overflow: ellipsis; white-space: nowrap; overflow: hidden"
          >History for {{ name }}</span
        >
      </div>
    </template>
    <DraftHistory :days="days" @close="close" />
  </Dialog>
</template>

<style scoped>
.timelineItemName {
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}
</style>
