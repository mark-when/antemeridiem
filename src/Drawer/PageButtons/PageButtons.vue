<script setup lang="ts">
import { type StyleValue, computed, nextTick, ref, watch } from "vue";
import PageButton from "./PageButton.vue";
import { usePageStore } from "@/Pages/pageStore";
import { useMovePages } from "./composables/useMovePages";
import NewPageButton from "./NewPageButton.vue";
import { type PendingPage, Page, type SomePage } from "@/Pages/src/Page";
import { useWindowChrome } from "@/App/composables/useWindowChrome";
import PanelButtons from "../PanelButtons.vue";
import PendingPageButton from "./PendingPageButton.vue";
import { useChromeLayout } from "@/App/composables/useChromeLayout.ts";
import { useSidebarStore } from "@/Sidebar/sidebarStore.ts";

const pageStore = usePageStore();
const sidebarStore = useSidebarStore();
const props = defineProps<{ paneId: number }>();

const pageButtons = ref<HTMLButtonElement[]>([]);

watch(
  () => pageStore.orderedPagesForPane(props.paneId),
  (op) => {
    nextTick(() => {
      const buttons = op.map(
        (p) =>
          document.getElementById(`pageButton${p.id}`) as HTMLButtonElement,
      );
      pageButtons.value = buttons;
    });
  },
);
const { moving, doneMoving, translations } = useMovePages(
  pageButtons,
  props.paneId,
);

const possiblyLoad = (page: PendingPage) => {
  if (page.storage?.type === "fileHandle") {
    pageStore.load(page);
  }
};

const { isWco } = useWindowChrome();
const { leftSidebarToggleReservedWidth } = useChromeLayout();

const dividerClass = (page: SomePage, i: number) => {
  const base = "mb-1";
  return base + "bg-transparent";
};
const computedStyle = computed<StyleValue>(() => {
  const style: StyleValue = {
    "--webkit-overflow-scrolling": "touch",
    scrollbarWidth: "none",
    transition: "padding-left 0.3s cubic-bezier(0.25, 1, 0.5, 1)",
  };
  style.marginBottom = "-2px";
  return style;
});

const isFirst = computed(() => pageStore.paneOrder.indexOf(props.paneId) === 0);
</script>

<template>
  <div
    class="tabRow hidden md:flex flex-1 min-w-0 flex-row items-center noScrollBar"
    :class="{ collapsed: isFirst && !sidebarStore.visible }"
    :style="computedStyle"
  >
    <div
      v-if="!isWco && isFirst"
      class="shrink-0"
      style="transition: width 0.3s cubic-bezier(0.25, 1, 0.5, 1)"
      :style="{
        width: sidebarStore.visible ? 0 : leftSidebarToggleReservedWidth,
      }"
    ></div>
    <template v-for="(page, i) in pageStore.orderedPagesForPane(props.paneId)">
      <PageButton
        v-if="page instanceof Page"
        :page="page"
        :translate="translations[i]"
        :key="page.id"
        :paneId="props.paneId"
        :isActive="pageStore.panes[props.paneId]?.activePageId === page.id"
        @moving="moving(i, $event)"
        @doneMoving="doneMoving"
      >
      </PageButton>
      <PendingPageButton
        v-else
        :key="page.id + 100"
        :id="page.id"
        :page="page"
        :translate="translations[i]"
        :paneId="props.paneId"
        :isActive="pageStore.panes[props.paneId]?.activePageId === page.id"
        @click="possiblyLoad(page)"
        @moving="moving(i, $event)"
        @doneMoving="doneMoving"
        :hasError="false"
      ></PendingPageButton>
      <div class="w-px shrink-0 h-1/2" :class="dividerClass(page, i)"></div>
    </template>
    <NewPageButton></NewPageButton>
    <div class="grow bg-mw-tab"></div>
  </div>
  <PanelButtons></PanelButtons>
</template>

<style scoped>
.tabRow {
  gap: clamp(0px, var(--mw-tab-gap), 1rem);
  --row-top: clamp(0px, var(--mw-tab-row-padding-top), 0.5rem);
  /* Reserve the label line, borders and bottom margin in short title bars. */
  --tab-padding-limit: calc((var(--titlebar-height) - var(--row-top) - 1.25rem - 4px) / 2);
  --tab-padding: clamp(0px, var(--mw-tab-padding-y), min(0.5rem, var(--tab-padding-limit)));
  padding-top: var(--row-top);
  padding-left: clamp(0px, var(--mw-tab-row-padding-left), 4rem);
}
.tabRow.collapsed {
  padding-left: clamp(0px, var(--mw-tab-row-padding-left-collapsed), 4rem);
}
</style>
