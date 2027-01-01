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
    class="p-1 m-1 outline-2 outline-solid disabled:text-mw-text-muted/60 relative rounded-sm transition"
    :class="
      selected
        ? 'outline-mw-accent text-mw-accent'
        : hovering
        ? 'outline-mw-border-strong'
        : 'outline-transparent'
    "
  >
    <slot></slot>
    <HoverHint :hovering="hovering" :title="title" :shortcut="shortcut" />
  </button>
</template>

<style scoped></style>
