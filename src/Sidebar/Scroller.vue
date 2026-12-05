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
    <!-- <svg
      class="h-5 w-5 px-px"
      focusable="false"
      aria-hidden="true"
      viewBox="8 7 8 8"
      fill="currentColor"
      :class="{
        'text-zinc-300 dark:text-zinc-700': !scrollActive,
        'text-zinc-400 dark:text-zinc-500': scrollActive,
      }"
    >
      <path
        d="M8.71 12.29 11.3 9.7c.39-.39 1.02-.39 1.41 0l2.59 2.59c.63.63.18 1.71-.71 1.71H9.41c-.89 0-1.33-1.08-.7-1.71"
      ></path>
    </svg> -->
    <div class="grid grid-cols-2">
      <div
        v-for="i in 28"
        class="h-[0.4rem] w-[0.4rem] rounded-full m-[2px] scrollerCircle"
        :class="{
          'bg-zinc-300 dark:bg-zinc-700': !scrollActive,
          'bg-zinc-400 dark:bg-zinc-500': scrollActive,
        }"
      ></div>
    </div>
    <!-- <svg
      class="h-5 w-5 px-px"
      focusable="false"
      aria-hidden="true"
      viewBox="8 9 8 8"
      fill="currentColor"
      :class="{
        'text-zinc-300 dark:text-zinc-700': !scrollActive,
        'text-zinc-400 dark:text-zinc-500': scrollActive,
      }"
    >
      <path
        d="m8.71 11.71 2.59 2.59c.39.39 1.02.39 1.41 0l2.59-2.59c.63-.63.18-1.71-.71-1.71H9.41c-.89 0-1.33 1.08-.7 1.71"
      ></path>
    </svg> -->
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
