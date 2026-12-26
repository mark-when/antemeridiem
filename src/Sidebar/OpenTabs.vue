<script setup lang="ts">
import StorageHeader from "./StorageHeader.vue";
import { computed, ref, watch } from "vue";
import { usePageStore } from "@/Pages/pageStore";
import { treeUi } from "@/Menu/Account/Tree/composables/useTreeUi";
import type { TreeItemSelectEvent } from "reka-ui";
import { Page } from "@/Pages/src/Page";
import type { SomePage } from "@/Pages/src/Page";
import {
  DraftStorage,
  FileHandleStorage,
  FileStorage,
  NativeFileStorage,
  type StorageType,
} from "@/Storage/Storager";
import { pathWithSlash } from "@/Menu/Account/utilities";
import FileIcon from "@/Menu/Account/Tree/FileIcon.vue";
import SidebarContextMenu from "./SidebarContextMenu.vue";

type OpenTreeItem = {
  key: string;
  icon?: string;
  label: string;
  pageId: number;
  storageType?: StorageType;
};

const pageStore = usePageStore();
const collapsed = ref(false);
const selectedKey = ref<string | null>(null);

const pageLabel = (page: SomePage) => {
  let label = "Untitled";
  let storageType: StorageType | undefined = undefined;

  if (page instanceof Page) {
    storageType = page.storage.type;
    if (page.storage.providerMetadata) {
      const pathParts = pathWithSlash(page.storage.providerMetadata.path).split("/");
      label = pathParts[pathParts.length - 1] || label;
    } else if (
      page.storage.type === "fileHandle" &&
      page.storage instanceof FileHandleStorage
    ) {
      label = page.storage.fileHandle.name;
    } else if (
      page.storage.type === "nativeFile" &&
      page.storage instanceof NativeFileStorage
    ) {
      label = page.storage.name;
    } else if (
      page.storage.type === "file" &&
      page.storage instanceof FileStorage
    ) {
      label = page.storage.name;
    } else if (
      page.storage.type === "draft" &&
      page.storage instanceof DraftStorage
    ) {
      label = page.storage.name || "Draft";
    }
  } else {
    storageType = page.storage?.type;
    if (page.storage?.type === "collab") {
      const pathParts = pathWithSlash(page.name).split("/");
      label = pathParts[pathParts.length - 1] || label;
    } else {
      label = page.name || "Untitled";
    }
  }
  return { label, storageType };
};

const treeItems = computed<OpenTreeItem[]>(() =>
  pageStore.allPagesOrdered.map((page) => {
    const { label, storageType } = pageLabel(page);
    return {
      key: `page-${page.id}`,
      icon:
        label === "(empty)"
          ? undefined
          : label.endsWith("md")
            ? "i-lucide-square-m"
            : label.endsWith(".mw") ||
                (storageType === "collab" && !label.includes("."))
              ? "i-lucide-notebook"
              : undefined,
      label,
      pageId: page.id,
      storageType,
    } satisfies OpenTreeItem;
  }),
);

const selectedModel = computed<OpenTreeItem | undefined>({
  get() {
    const activeId = pageStore.activePage?.id;
    if (selectedKey.value) {
      return treeItems.value.find((i) => i.key === selectedKey.value);
    }
    if (typeof activeId === "number") {
      return treeItems.value.find((i) => i.pageId === activeId);
    }
    return undefined;
  },
  set(nextItem) {
    selectedKey.value = nextItem?.pageId ? nextItem.key : null;
  },
});

const onSelect = (e: TreeItemSelectEvent<OpenTreeItem>) => {
  const item = e.detail.value as OpenTreeItem;
  if (!item) return;
  if (typeof item.pageId === "number") {
    selectedKey.value = item.key;
    const paneId = pageStore.paneContainingPage(item.pageId);
    pageStore.setActivePage(item.pageId, paneId);
  }
};

watch(
  () => pageStore.activePage?.id,
  (id) => {
    if (typeof id === "number") {
      const item = treeItems.value.find((i) => i.pageId === id);
      if (item) {
        selectedKey.value = item.key;
      }
    }
  },
);

const click = () => {
  collapsed.value = !collapsed.value;
};

</script>

<template>
  <StorageHeader @click="click" class="top-0 z-1">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="h-4 w-4 ml-0.5 mr-2"
    >
      <path d="m9 18 6-6-6-6" v-show="collapsed" />
      <path d="m6 9 6 6 6-6" v-show="!collapsed" />
    </svg>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="h-3 w-3 mr-1"
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M3 9h18" />
    </svg>
    <span class="text-xs">TABS</span>
    <div class="ml-auto hidden group-hover:block">
      <SidebarContextMenu></SidebarContextMenu>
    </div>
  </StorageHeader>
  <div class="flex flex-col pt-1 mb-8" v-show="!collapsed">
    <UTree
      trailing-icon=""
      v-model="selectedModel"
      :items="treeItems"
      :get-key="(i: any) => i.key"
      selection-behavior="replace"
      color="neutral tree"
      size="sm"
      :ui="treeUi"
      @select="onSelect"
    >
      <template #item-leading="{ item }">
        <FileIcon
          :file-type="
            item.label === '(empty)'
              ? undefined
              : item.label.endsWith('.md')
                ? '.md'
                : item.label.endsWith('.mw') || !item.label.includes('.')
                  ? '.mw'
                  : undefined
          "
        ></FileIcon>
      </template>
      <template #item-label="{ item }">
        <span
          v-if="!item.label.endsWith('.mw') && !item.label.endsWith('.md')"
          >{{ item.label }}</span
        ><span v-else
          ><span>{{ item.label.substring(0, item.label.length - 3) }}</span
          ><span class="dark:text-zinc-500 text-zinc-400">{{
            item.label.substring(item.label.length - 3)
          }}</span></span
        >
      </template>
    </UTree>
  </div>
</template>

<style scoped></style>
