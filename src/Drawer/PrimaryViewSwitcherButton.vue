<script setup lang="ts">
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import { ref } from "vue";
import HoverHint from "./HoverHint.vue";

defineProps<{ selected: boolean; title?: string; shortcut?: string }>();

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
    class="px-[0.3rem] py-[0.2rem] text-zinc-100 disabled:text-zinc-400 dark:disabled:text-zinc-500 relative rounded-sm"
    :class="hovering ? 'bg-theme-700' : 'bg-theme-600'"
  >
    <slot></slot>
    <HoverHint
      :hovering="hovering"
      :title="title"
      :shortcut="shortcut"
      v-if="title"
    />
  </button>
</template>

<style scoped>
/* button {
  background: var(--theme-primary-700)
} */
</style>
