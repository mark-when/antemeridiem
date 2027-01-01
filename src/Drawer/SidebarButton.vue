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
    class="h-7 w-8 p-0 inline-flex items-center justify-center disabled:text-mw-text-muted/60 relative ring-mw-ring rounded-sm active:text-mw-text"
    :class="{
      'bg-mw-hover': hovering,
      'text-mw-text-muted': !selected,
      'bg-mw-hover text-mw-text-secondary border-mw-border':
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
