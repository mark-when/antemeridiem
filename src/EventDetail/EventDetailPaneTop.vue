<script setup lang="ts">
import CommandBarButton from "@/Editor/CommandBar/CommandBarButton.vue";
import { computed, watch } from "vue";
import { useGlobalEventDetailStore } from "./globalEventDetailStore";
import { storeToRefs } from "pinia";
import { usePageStore } from "@/Pages/pageStore";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import {
  DraftStorage,
  FileHandleStorage,
} from "@/Storage/Storager";
import { getLast } from "@markwhen/parser";

const globalDetail = useGlobalEventDetailStore();
const { selection } = storeToRefs(globalDetail);
const pageStore = usePageStore();

const selectionPath = computed(() => selection.value?.path);
const selectionPageState = computed(() => {
  const sel = selection.value;
  if (!sel || sel.pageId == null) {
    return undefined;
  }
  return pageStore.pageStates[sel.pageId];
});

watch(selectionPageState, (state) => {
  if (!state) {
    globalDetail.clearSelection();
  }
});

const resolve = (path: EventPath) => {
  const pageState = selectionPageState.value;
  if (!pageState) {
    return undefined;
  }
  return pageState.eventFinder(computed(() => path)).value;
};

const detailEvent = computed(() => {
  const path = selectionPath.value;
  if (!path) {
    return undefined;
  }
  return resolve(path);
});

const prev = computed<EventPath | undefined>(() => {
  const current = selectionPath.value;
  if (!current) {
    return undefined;
  }

  let tempPath = current;
  const last = () => tempPath[tempPath.length - 1];
  do {
    if (last() > 0) {
      tempPath = [...tempPath.slice(0, -1), last() - 1];
      if (!tempPath.length) {
        return undefined;
      }
      const possibleSibling = resolve(tempPath);
      if (possibleSibling) {
        const lastOfSibling = getLast(possibleSibling);
        return [...tempPath, ...lastOfSibling.path];
      }
    } else {
      tempPath = [...tempPath.slice(0, -1)];
      if (!tempPath.length) {
        return undefined;
      }
      const possibleNode = resolve(tempPath);
      if (possibleNode) {
        return tempPath;
      }
    }
  } while (tempPath.length);
});

const next = computed<EventPath | undefined>(() => {
  const current = selectionPath.value;
  if (!current || !current.length) {
    return undefined;
  }

  let tempPath = current;
  let pathAttempt: EventPath = [...tempPath, 0];
  let possibleNode = resolve(pathAttempt);
  if (possibleNode) {
    return pathAttempt;
  }
  do {
    pathAttempt = [
      ...tempPath.slice(0, -1),
      tempPath[tempPath.length - 1] + 1,
    ];
    possibleNode = resolve(pathAttempt);
    if (possibleNode) {
      return pathAttempt;
    }
    if (tempPath.length > 1) {
      pathAttempt = [
        ...tempPath.slice(0, -2),
        tempPath[tempPath.length - 2] + 1,
      ];
      possibleNode = resolve(pathAttempt);
      if (possibleNode) {
        return pathAttempt;
      }
    }
    tempPath = tempPath.slice(0, -1);
  } while (tempPath.length);
});

const hasPrev = computed(() => !!prev.value);
const hasNext = computed(() => !!next.value);

const fileName = computed(() => {
  const sel = selection.value;
  if (!sel || sel.pageId == null) return "";
  const pageState = pageStore.pageStates[sel.pageId];
  const storage = pageState?.page?.storage;
  if (storage?.providerMetadata) {
    return storage.providerMetadata.name;
  }
  if (storage instanceof DraftStorage) {
    return storage.name ?? "Draft";
  }
  if (storage instanceof FileHandleStorage) {
    return storage.fileHandle.name;
  }
  // fallback
  return (storage as any)?.name ?? "";
});

const selectPrev = () => {
  if (prev.value) {
    globalDetail.setSelection({ pageId: selection.value?.pageId ?? null, path: prev.value });
  }
};

const selectNext = () => {
  if (next.value) {
    globalDetail.setSelection({ pageId: selection.value?.pageId ?? null, path: next.value });
  }
};
</script>

<template>
  <div
    class="flex flex-row items-center text-sm gap-2 noScrollBar font-medium font-sans px-2"
  >
    <CommandBarButton
      :disabled="!hasPrev || !detailEvent"
      @click="selectPrev"
    >
      <div class="flex flex-row items-center">
        <svg
          class="w-4 h-4"
          focusable="false"
          aria-hidden="true"
          viewBox="0 1 24 24"
          fill="currentColor"
        >
          <path
            d="M14.71 6.71a.9959.9959 0 0 0-1.41 0L8.71 11.3c-.39.39-.39 1.02 0 1.41l4.59 4.59c.39.39 1.02.39 1.41 0 .39-.39.39-1.02 0-1.41L10.83 12l3.88-3.88c.39-.39.38-1.03 0-1.41z"
          ></path>
        </svg>
      </div>
    </CommandBarButton>
    <div
      class="flex-1 text-center text-xs text-zinc-500 dark:text-zinc-400 truncate"
    >
      {{ fileName || "" }}
    </div>
    <CommandBarButton
      :disabled="!hasNext || !detailEvent"
      @click="selectNext"
      class="ml-auto"
    >
      <svg
        class="w-4 h-4"
        focusable="false"
        aria-hidden="true"
        viewBox="0 1 24 24"
        fill="currentColor"
      >
        <path
          d="M9.29 6.71c-.39.39-.39 1.02 0 1.41L13.17 12l-3.88 3.88c-.39.39-.39 1.02 0 1.41.39.39 1.02.39 1.41 0l4.59-4.59c.39-.39.39-1.02 0-1.41L10.7 6.7c-.38-.38-1.02-.38-1.41.01z"
        ></path></svg
    ></CommandBarButton>
  </div>
</template>

<style scoped></style>
