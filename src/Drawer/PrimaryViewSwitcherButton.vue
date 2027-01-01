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
    class="px-[0.3rem] py-[0.2rem] text-mw-text-on-accent disabled:text-mw-text-muted/60 relative rounded-sm"
    :class="hovering ? 'bg-mw-accent-hover' : 'bg-mw-accent'"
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

<style scoped></style>
