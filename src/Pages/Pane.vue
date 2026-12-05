<script setup lang="ts">
import { usePageStore } from "./pageStore";
import { Page as PageModel, PendingPage as PendingPageModel } from "./src/Page";
import Page from "@/Pages/Page.vue";
import EmptyPage from "@/Pages/EmptyPage/EmptyPage.vue";
import PendingPage from "./PendingPage.vue";
import Drawer from "@/Drawer/Drawer.vue";
import { computed, provide } from "vue";
import { paneKey } from "./composables/pageKey";
import { useWindowChrome } from "@/App/composables/useWindowChrome";
import { useChromeLayout } from "@/App/composables/useChromeLayout";

const props = defineProps<{
  paneId: number;
  i: number;
}>();

const pageStore = usePageStore();
const { isWco } = useWindowChrome();
const {
  leftSidebarToggleReservationDragStyle,
  leftSidebarToggleReservationSlotStyle,
  paneLeftReservationStyle,
  rightSidebarToggleReservationDragStyle,
  rightSidebarToggleReservationSlotStyle,
  paneRightReservationStyle,
} = useChromeLayout();

provide(
  paneKey,
  computed(() => ({ paneId: props.paneId })),
);

const mouseDown = () => {
  const iFrames = document.querySelectorAll("iframe");
  iFrames.forEach((frame) => frame.blur());
  pageStore.setActivePane(props.paneId);
};

const isLast = computed(() => {
  return (
    pageStore.paneOrder.indexOf(props.paneId) === pageStore.paneOrder.length - 1
  );
});

const isFirst = computed(() => {
  return pageStore.paneOrder.indexOf(props.paneId) === 0;
});
</script>

<template>
  <div
    role="region"
    :aria-label="`Document pane ${i + 1}`"
    class="flex flex-col w-full h-full flex-1 min-w-0 dark:border-l-zinc-950 border-l-zinc-200 border-t-transparent"
    @mousedown="mouseDown"
  >
    <div
      class="w-full h-full min-h-0 pb-2 order-1 md:order-2 pt-2 md:pt-0"
      :class="{
        'pr-2': isLast,
        'pr-1': !isLast,
        'pl-2': isFirst,
        'pl-1': !isFirst,
      }"
    >
      <EmptyPage
        v-if="!pageStore.orderedPagesForPane(paneId).length"
      ></EmptyPage>
      <template
        v-for="page in pageStore.orderedPagesForPane(paneId)"
        :key="page.id"
      >
        <Page
          v-if="page instanceof PageModel"
          :page="page"
          v-show="page.id === pageStore.panes[paneId]?.activePageId"
        ></Page>
        <PendingPage
          v-else-if="page instanceof PendingPageModel"
          :pending="page"
          v-show="page.id === pageStore.panes[paneId]?.activePageId"
        ></PendingPage>
      </template>
    </div>
    <Drawer
      :pane-id="paneId"
      :i="i"
      :is-first="i === 0"
      :is-last="i === pageStore.paneOrder.length - 1"
      class="order-1"
    >
      <template v-if="i === 0" #left>
        <div
          class="flex"
          v-if="isWco"
          style="transition: width 0.3s cubic-bezier(0.25, 1, 0.5, 1)"
          :style="paneLeftReservationStyle"
        >
          <div
            class="grow h-full sidebarToggleDragRegion"
            :style="leftSidebarToggleReservationDragStyle"
          ></div>
          <div
            class="sidebarToggleNoDragRegion"
            :style="leftSidebarToggleReservationSlotStyle"
          ></div>
        </div>
      </template>
      <template #right>
        <div
          class="hidden md:flex shrink-0 h-full"
          :style="paneRightReservationStyle"
          v-if="i === pageStore.paneOrder.length - 1"
        >
          <div class="grow h-full sidebarToggleDragRegion"></div>
          <div
            class="h-full sidebarToggleNoDragRegion"
            :style="rightSidebarToggleReservationSlotStyle"
          ></div>
          <div
            class="h-full sidebarToggleDragRegion"
            :style="rightSidebarToggleReservationDragStyle"
          ></div>
        </div>
      </template>
    </Drawer>
  </div>
</template>

<style scoped>
.sidebarToggleDragRegion {
  app-region: drag;
  -webkit-app-region: drag;
}

.sidebarToggleNoDragRegion {
  app-region: no-drag;
  -webkit-app-region: no-drag;
}
</style>
