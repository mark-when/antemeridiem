<script setup lang="ts">
import { useWindowChrome } from "@/App/composables/useWindowChrome";
import { usePageStore } from "./pageStore";
import Pane from "./Pane.vue";
import EmptyPage from "./EmptyPage/EmptyPage.vue";
import { computed, onBeforeUnmount, ref, type CSSProperties } from "vue";
import { useAppStore } from "@/App/appStore";

const appStore = useAppStore();
const pageStore = usePageStore();
const { isStandalone } = useWindowChrome();

const paneContainer = ref<HTMLElement>();
const minPaneWidth = 20;

const paneStyles = computed<Record<number, CSSProperties>>(() => {
  const totalWeight =
    pageStore.paneOrder.reduce(
      (sum, id) => sum + (pageStore.panes[id]?.width ?? 1),
      0,
    ) || 1;
  return pageStore.paneOrder.reduce(
    (acc, id) => {
      const weight = pageStore.panes[id]?.width ?? 1;
      acc[id] = {
        flex: "0 0 auto",
        width: `${(weight / totalWeight) * 100}%`,
        minWidth: `${minPaneWidth}px`,
        maxWidth: "100%",
      };
      return acc;
    },
    {} as Record<number, CSSProperties>,
  );
});

const paneStyle = (paneId: number) => paneStyles.value[paneId] ?? {};

const handleOffsets = computed(() => {
  const totalWeight =
    pageStore.paneOrder.reduce(
      (sum, id) => sum + (pageStore.panes[id]?.width ?? 1),
      0,
    ) || 1;
  const offsets: number[] = [];
  let acc = 0;
  for (let i = 0; i < pageStore.paneOrder.length - 1; i++) {
    const id = pageStore.paneOrder[i];
    acc += pageStore.panes[id]?.width ?? 1;
    offsets.push((acc / totalWeight) * 100);
  }
  return offsets;
});

let activeHandleIndex: number | null = null;
let lastClientX = 0;
let containerWidth = 0;

const clientX = (e: MouseEvent | TouchEvent) =>
  e instanceof MouseEvent ? e.clientX : (e.touches[0]?.clientX ?? 0);

const stopResize = () => {
  activeHandleIndex = null;
  window.removeEventListener("mousemove", onMove);
  window.removeEventListener("touchmove", onMove);
  window.removeEventListener("mouseup", stopResize);
  window.removeEventListener("touchend", stopResize);

  appStore.clearGlobalClass();
};

const onMove = (e: MouseEvent | TouchEvent) => {
  if (activeHandleIndex === null) {
    return;
  }
  const x = clientX(e);
  const delta = x - lastClientX;
  lastClientX = x;
  pageStore.resizeAdjacentPanes(
    activeHandleIndex,
    delta,
    containerWidth,
    minPaneWidth,
  );
};

const startResize = (index: number, e: MouseEvent | TouchEvent) => {
  const container = paneContainer.value;
  if (!container) {
    return;
  }
  activeHandleIndex = index;
  containerWidth = container.getBoundingClientRect().width;
  lastClientX = clientX(e);
  window.addEventListener("mousemove", onMove);
  window.addEventListener("touchmove", onMove);
  window.addEventListener("mouseup", stopResize);
  window.addEventListener("touchend", stopResize);

  appStore.setGlobalClass("resizing");
};

onBeforeUnmount(() => stopResize());
</script>

<template>
  <div
    class="flex w-full h-full relative min-w-0"
    v-if="pageStore.paneOrder.length"
    style="min-height: 0"
    ref="paneContainer"
  >
    <Pane
      v-for="(paneId, i) in pageStore.paneOrder"
      :pane-id="paneId"
      :key="paneId"
      :i="i"
      :style="paneStyle(paneId)"
    ></Pane>
    <div
      v-for="(offset, i) in handleOffsets"
      :key="`pane-handle-${i}`"
      class="absolute top-0 h-full w-2 -ml-1 cursor-col-resize z-20 touch-none group flex items-center justify-center"
      :style="{ left: `${offset}%` }"
      @mousedown.prevent="startResize(i, $event)"
      @touchstart.prevent="startResize(i, $event)"
    >
      <div class="w-1 h-full transition group-hover:bg-theme-400"></div>
    </div>
  </div>
  <EmptyPage
    v-else
    :class="{
      'border-b': isStandalone,
      'border-t': isStandalone,
    }"
  ></EmptyPage>
</template>

<style scoped></style>
