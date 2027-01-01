<script setup lang="ts">
import { useAppStore } from "@/App/appStore";
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import { hoveringPathEffect } from "@/Editor/CodeMirror/composables/hoveringPath";
import { usePageStore } from "@/Pages/pageStore";
import { useSettingsStore } from "@/Settings/settingsStore";
import { EditorView } from "@codemirror/view";
import { type Eventy, toArray, isEvent } from "@markwhen/parser";
import { computed, onMounted, ref, unref } from "vue";
import { useSidebarStore } from "./sidebarStore";

const appStore = useAppStore();
const pageStore = usePageStore();
const settingsStore = useSettingsStore();
const sidebarStore = useSidebarStore();

const scrollActive = ref(false);
const nodes = ref<{ eventy: Eventy; path: number[] }[]>([]);
const scrollerElement = ref<HTMLDivElement>();

let initialTouchY = 0;
let initialIndex = 0;
let scrollerElementRect: DOMRect;

const moveListener = (e: TouchEvent) => {
  const touch = e.touches[0];
  const diffFromInitialTouchY = initialTouchY - touch.pageY;
  const index = Math.min(
    nodes.value.length - 1,
    Math.max(1, Math.floor(initialIndex - diffFromInitialTouchY / 5))
  );

  const cm = pageStore.activePageState!.codeMirror;

  const node = nodes.value[index];
  const path = node.path;
  // @ts-ignore
  cm.hoveringEventPaths = path;
  const selectionIndex = node.eventy.textRanges!.whole.from;
  unref(cm.editorView)?.dispatch({
    effects: [
      hoveringPathEffect.of(path),
      EditorView.scrollIntoView(selectionIndex, {
        y: "center",
      }),
    ],
    selection: {
      anchor: selectionIndex,
    },
  });
  pageStore.activePageState?.visualizations.jumpToPath(path);
};

const scrollStart = (e: TouchEvent) => {
  scrollActive.value = true;
  initialTouchY = e.touches[0].pageY;
  scrollerElementRect = scrollerElement.value!.getBoundingClientRect();

  const cm = pageStore.activePageState!.codeMirror;
  const editorView = unref(cm.editorView)!;
  const middleOfDoc = editorView.posAtCoords(
    {
      x: window.innerWidth / 4,
      y: window.innerHeight / 2,
    },
    false
  );

  const eventMap = unref(pageStore.activePageState!.eventMap);
  const closestEvent = eventMap(middleOfDoc);

  nodes.value = toArray(
    unref(pageStore.activePageState!.markwhen.markwhen)?.events
  );
  initialIndex = nodes.value.findIndex(
    (n) => n.path.join(",") === closestEvent?.join(",")
  );
  document.addEventListener("touchmove", moveListener);
  const remove = () => {
    document.removeEventListener("touchmove", moveListener);
    scrollActive.value = false;
  };
  document.addEventListener("touchend", remove);
  document.addEventListener("touchcancel", remove);
};
const ts = ref(false);

const shouldShow = computed(() => {
  return (
    ts.value &&
    settingsStore.useSidebarScroller &&
    pageStore.activePage &&
    pageStore.activePage.storage &&
    pageStore.activePageState &&
    unref(pageStore.activePageState!.panels.editorPanelState).visible &&
    (!appStore.isMobile || !sidebarStore.visible)
  );
});

onMounted(() => {
  ts.value = useIsTouchscreen().isTouchscreen.value;
});
</script>

<template>
  <div
    ref="scrollerElement"
    class="flex flex-col mb-4 w-[2.4rem] sidebarScroller shrink overflow-hidden rounded-sm transition w-full px-2 place-items-center"
    @touchstart.prevent.stop="scrollStart"
    v-show="shouldShow"
  >
    <!-- scroller chevron up -->
    <div class="grid grid-cols-2">
      <div
        v-for="i in 28"
        class="h-[0.4rem] w-[0.4rem] rounded-full m-[2px] scrollerCircle"
        :class="{
          'bg-mw-border-strong': !scrollActive,
          'bg-mw-text-muted': scrollActive,
        }"
      ></div>
    </div>
    <!-- scroller chevron down -->
  </div>
</template>

<style>
.sidebarScroller {
  /* max-height: calc(30 * var(--vh)); */
}
.dark {
  .scrollerCircle {
    box-shadow: inset 0 0 3px 1px #1a181870;
  }
}
</style>
