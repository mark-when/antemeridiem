<script setup lang="ts">
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import { ref } from "vue";
import HoverHint from "./HoverHint.vue";

defineProps<{
  selected: boolean;
  title?: string;
  shortcut?: string;
}>();

const hovering = ref(false);
const { canHover } = useIsTouchscreen();

const events = canHover.value
  ? {
      mouseover: () => {
        hovering.value = true;
      },
      mouseleave: () => {
        hovering.value = false;
      },
    }
  : {};
</script>

<template>
  <button
    v-on="events"
    style="text-overflow: ellipsis; overflow: hidden"
    class="text-zinc-500  md:py-[0.2rem] md:px-[0.3rem] p-2 rounded-lg md:rounded-sm dark:border-zinc-700 text-center justify-center flex flex-row gap-1 shrink-0 items-center disabled:text-zinc-400 dark:disabled:text-zinc-500 relative dark:ring-zinc-600 ring-zinc-400"
    :class="{
      'dark:bg-zinc-700/75 bg-zinc-50 dark:text-zinc-200': selected,
      'bg-zinc-100 dark:bg-zinc-800': hovering && !selected,
      'dark:text-zinc-400': !selected,
    }"
  >
    <slot></slot>
  </button>
</template>

<style scoped></style>
