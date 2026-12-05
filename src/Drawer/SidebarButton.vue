<script setup lang="ts">
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import { ref } from "vue";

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
    class="h-7 w-8 p-0 inline-flex items-center justify-center disabled:text-zinc-400 dark:disabled:text-zinc-500 relative dark:ring-zinc-600 ring-zinc-400 rounded-sm active:text-zinc-800 dark:active:text-zinc-200"
    :class="{
      'bg-zinc-200 dark:bg-zinc-800': hovering,
      'dark:text-zinc-400 text-zinc-500': !selected,
      'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 dark:border-zinc-700':
        selected,
    }"
  >
    <slot></slot>
  </button>
</template>

<style scoped>
button {
  app-region: no-drag;
  -webkit-app-region: no-drag;
}
</style>
