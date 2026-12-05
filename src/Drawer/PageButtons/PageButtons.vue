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

const computedClass = computed(() => {
  const wco = "pt-[0.275rem]";
  if (isFirst.value) {
    return wco + " " + (sidebarStore.visible ? "pl-6" : "pl-3");
  }
  return wco + " " + "pl-6";
});

const isFirst = computed(() => pageStore.paneOrder.indexOf(props.paneId) === 0);
</script>

<template>
  <div
    class="hidden md:flex flex-1 min-w-0 flex-row items-center noScrollBar gap-0.25"
    :class="computedClass"
    :style="computedStyle"
  >
    <div
      v-if="!isWco && isFirst"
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
    <div class="grow bg-zinc-200 dark:bg-zinc-950"></div>
  </div>
  <PanelButtons></PanelButtons>
</template>

<style scoped></style>
