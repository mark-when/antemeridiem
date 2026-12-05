<script setup lang="ts">
import { watch } from "vue";
import { usePanelResize } from "@/Panels/composables/usePanelResize";
import { clampSidebarWidth, useSidebarStore } from "../Sidebar/sidebarStore";

const sidebarStore = useSidebarStore();

const emit = defineEmits<{
  (event: "tempResize", x: number): void;
  (event: "resize", x: number): void;
  (event: "resizing", r: boolean): void;
}>();

const { resizeMouseDown, xDiff, resizing } = usePanelResize((diff: number) => {
  sidebarStore.rightWidth = clampSidebarWidth(sidebarStore.rightWidth - diff);
});

watch(xDiff, (x) => {
  emit("tempResize", -x);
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
    :style="{
      left: '-0.125rem',
    }"
  >
    <div
      class="w-px h-full transition rounded-sm"
      :class="{
        'bg-transparent': false,
        'group-hover:bg-theme-400': true,
      }"
    ></div>
  </div>
</template>

<style scoped></style>
