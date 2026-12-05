<script setup lang="ts">
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import { ref } from "vue";
import HoverHint from "./HoverHint.vue";

defineProps<{ selected: boolean; title: string; shortcut?: string }>();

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
    class="p-1 m-1 outline-2 outline-solid disabled:text-zinc-400 dark:disabled:text-zinc-500 relative rounded-sm transition"
    :class="
      selected
        ? 'outline-theme-500 dark:outline-theme-400 text-theme-800 dark:text-theme-100'
        : hovering
        ? 'outline-zinc-300 dark:outline-zinc-600'
        : 'outline-transparent'
    "
  >
    <slot></slot>
    <HoverHint :hovering="hovering" :title="title" :shortcut="shortcut" />
  </button>
</template>

<style scoped></style>
