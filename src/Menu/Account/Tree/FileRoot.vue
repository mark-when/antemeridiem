<script setup lang="ts">
import { ref, watch, type PropType } from "vue";
import type { TreeItemSelectEvent } from "reka-ui";
import { ChevronDown, ChevronRight } from "lucide-vue-next";
import Spinner from "@/utilities/Spinner.vue";
import FileIcon from "./FileIcon.vue";
import { productUi } from "@/ProductPackages/productComposition";

type LocalTreeItem = {
  key: string;
  label: string;
  kind: "file" | "directory";
  icon?: string;
  relativePath: string;
  rootId: string;
  leaf?: boolean;
  children?: LocalTreeItem[];
  slot?: string;
  class?: string;
  ui?: {
    item?: string;
    itemWithChildren?: string;
    link?: string;
  };
};

type LocalRoot = {
  id: string;
  name: string;
  items: LocalTreeItem[];
  expandedKeys: string[];
  selected: LocalTreeItem[];
  loading: boolean;
};

const pathsForItem = (item: LocalTreeItem): string[] => [
  item.relativePath,
  ...(item.children?.flatMap(pathsForItem) || []),
];

const props = defineProps<{
  root: LocalRoot;
  items: LocalTreeItem[];
  supportsFileObserver: boolean;
  showOpenOnly: boolean;
  treeUi: Record<string, any>;
  isAlone: boolean;
}>();

const emit = defineEmits<{
  (event: "update:selected", value: LocalTreeItem[]): void;
  (event: "update:expanded", value: string[]): void;
  (event: "refresh"): void;
  (event: "remove"): void;
  (event: "open"): void;
  (event: "root-contextmenu", e: MouseEvent): void;
  (event: "contextmenu", e: MouseEvent): void;
  (event: "select", e: TreeItemSelectEvent<LocalTreeItem>): void;
  (event: "dragstart", e: DragEvent): void;
  (event: "dragover", e: DragEvent): void;
  (event: "drop", e: DragEvent): void;
  (event: "dragend", e: DragEvent): void;
  (event: "pointerdown", e: PointerEvent): void;
}>();

const updateSelected = (value: LocalTreeItem[]) => {
  emit("update:selected", value);
};

const updateExpanded = (value: string[]) => {
  emit("update:expanded", value);
};

const collapsed = ref(props.showOpenOnly);

const toggleCollapsed = () => {
  emit("open");
  collapsed.value = !collapsed.value;
};
</script>

<template>
  <div class="flex flex-col gap-1">
    <div
      class="group flex items-center px-4 py-0.5 text-xs font-semibold dark:text-zinc-400 dark:hover:text-zinc-300 text-zinc-500/90 hover:text-zinc-600 cursor-pointer select-none"
      @contextmenu.prevent="emit('root-contextmenu', $event)"
      @click="toggleCollapsed"
    >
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
        <path d="m9 18 6-6-6-6" v-show="collapsed"></path>
        <path d="m6 9 6 6 6-6" v-show="!collapsed"></path>
      </svg>
      <span class="truncate pl-0.5" :title="root.name">{{ root.name }}</span>
      <div
        class="ml-auto flex group-hover:text-current items-center gap-1 text-transparent"
      >
        <span
          v-if="!supportsFileObserver"
          class="text-[10px] uppercase text-zinc-500"
        >
          Live updates unavailable
        </span>
        <UTooltip text="Refresh" arrow>
          <button
            class="p-1 rounded-sm dark:hover:bg-zinc-800 hover:bg-zinc-200"
            @click.prevent.stop="emit('refresh')"
            title="Refresh"
          >
            <svg
              class="h-3 w-3"
              focusable="false"
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="currentColor"
              stroke="currentColor"
              stroke-width="0.5"
              v-show="!root.loading"
            >
              <path
                d="m18.65 8.35-2.79 2.79c-.32.32-.1.86.35.86H18c0 3.31-2.69 6-6 6-.79 0-1.56-.15-2.25-.44-.36-.15-.77-.04-1.04.23-.51.51-.33 1.37.34 1.64.91.37 1.91.57 2.95.57 4.42 0 8-3.58 8-8h1.79c.45 0 .67-.54.35-.85l-2.79-2.79c-.19-.2-.51-.2-.7-.01M6 12c0-3.31 2.69-6 6-6 .79 0 1.56.15 2.25.44.36.15.77.04 1.04-.23.51-.51.33-1.37-.34-1.64C14.04 4.2 13.04 4 12 4c-4.42 0-8 3.58-8 8H2.21c-.45 0-.67.54-.35.85l2.79 2.79c.2.2.51.2.71 0l2.79-2.79c.31-.31.09-.85-.36-.85z"
              ></path>
            </svg>
            <Spinner v-show="root.loading" class="h-3 w-3" />
          </button>
        </UTooltip>
        <UTooltip text="Remove" arrow>
          <button
            class="p-1 rounded-sm dark:hover:bg-zinc-800 hover:bg-zinc-200"
            @click.prevent.stop="emit('remove')"
            title="Remove"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-3 w-3"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </UTooltip>
      </div>
    </div>
    <div v-show="!collapsed">
      <UTree
        :expanded-icon="ChevronDown"
        :collapsed-icon="ChevronRight"
        trailing-icon=""
        :model-value="root.selected"
        :expanded="root.expandedKeys"
        :items="items"
        color="neutral tree"
        :get-key="(i: any) => i.key"
        size="sm"
        selection-behavior="replace"
        :ui="treeUi"
        @contextmenu.prevent="emit('contextmenu', $event)"
        @update:model-value="updateSelected"
        @update:expanded="updateExpanded"
        @select="emit('select', $event)"
        @dragstart.capture="emit('dragstart', $event)"
        @dragover.capture="emit('dragover', $event)"
        @drop.capture="emit('drop', $event)"
        @dragend.capture="emit('dragend', $event)"
        @pointerdown.capture="emit('pointerdown', $event)"
      >
        <template #inline-new-wrapper="slotProps">
          <slot name="inline-new-wrapper" v-bind="slotProps" />
        </template>
        <template #inline-rename-wrapper="slotProps">
          <slot name="inline-rename-wrapper" v-bind="slotProps" />
        </template>
        <template #item-leading="{ item, expanded }">
          <FileIcon
            :folder="!!item.children"
            :expanded="expanded"
            :file-type="
              item.key.endsWith('.mw')
                ? '.mw'
                : item.key.endsWith('.md')
                  ? '.md'
                  : undefined
            "
          ></FileIcon>
        </template>
        <template #item-label="{ item }"
          ><span
            v-if="!item.label.endsWith('.mw') && !item.label.endsWith('.md')"
            >{{ item.label }}</span
          ><span v-else
            ><span>{{ item.label.substring(0, item.label.length - 3) }}</span
            ><span class="dark:text-zinc-500 text-zinc-400">{{
              item.label.substring(item.label.length - 3)
            }}</span></span
          ></template
        >
        <template #item-trailing="{ item }">
          <component
            :is="productUi.fileStatus"
            v-if="productUi.fileStatus"
            :root-name="root.name"
            :paths="pathsForItem(item)"
          />
        </template>
      </UTree>
    </div>
  </div>
</template>
