<script setup lang="ts">
import { usePanelResize } from "@/Panels/composables/usePanelResize";
import { watch } from "vue";
import { clampSidebarWidth, useSidebarStore } from "./sidebarStore";

const sidebarStore = useSidebarStore();

const emit = defineEmits<{
  (event: "tempResize", x: number): void;
  (event: "resize", x: number): void;
  (event: "resizing", r: boolean): void;
}>();

const { resizeMouseDown, xDiff, resizing } = usePanelResize((diff: number) => {
  sidebarStore.width = clampSidebarWidth(sidebarStore.width + diff);
});

watch(xDiff, (x) => {
  emit("tempResize", x);
});

watch(resizing, (r) => {
  emit("resizing", r);
});
</script>

<template>
  <div
    @mousedown.prevent="resizeMouseDown"
    @touchstart.prevent="resizeMouseDown"
    class="absolute top-0 bottom-0 w-1 group transition flex flex-row items-center justify-center hover:bg-theme-400 cursor-col-resize z-30"
    id="sidebarResizer"
    :style="{
      left: `${clampSidebarWidth(sidebarStore.width + xDiff) - 2}px`,
    }"
  ></div>
</template>

<style scoped>
</style>
