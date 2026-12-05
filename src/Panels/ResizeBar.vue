<script setup lang="ts">
import { watch } from "vue";
import { usePanelResize } from "./composables/usePanelResize";
import { usePage } from "@/Pages/composables/usePage";

const props = defineProps<{
  i: number;
  left: number;
}>();

const emit = defineEmits<{
  (event: "tempResize", x: number): void;
  (event: "resize", x: number): void;
  (event: "resizing", r: boolean): void;
}>();

const page = usePage();
const { resizeMouseDown, xDiff, resizing } = usePanelResize((diff: number) => {
  emit("resize", diff);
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
    class="absolute top-0 bottom-0 w-1 group transition flex flex-row items-center justify-center"
    :style="{
      left: `calc(${left + xDiff}px - 0.125rem)`,
    }"
    :class="{
      'hover:bg-theme-400 cursor-ew-resize z-30': !page.panels.isMoving.value,
    }"
  >
    <div
      class="w-px h-full transition rounded-sm"
      :class="{
        'bg-transparent': page.panels.isMoving.value,
        'bg-zinc-300 dark:bg-zinc-700 group-hover:bg-theme-400':
          !page.panels.isMoving.value,
      }"
    ></div>
  </div>
</template>

<style scoped></style>
