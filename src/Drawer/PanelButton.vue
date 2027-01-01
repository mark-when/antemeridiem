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
    class="text-mw-text-muted md:py-[0.2rem] md:px-[0.3rem] p-2 rounded-lg md:rounded-sm border-mw-border text-center justify-center flex flex-row gap-1 shrink-0 items-center disabled:text-mw-text-muted/60 relative ring-mw-ring"
    :class="{
      'bg-mw-elevated text-mw-text': selected,
      'bg-mw-hover': hovering && !selected,
      'text-mw-text-muted': !selected,
    }"
  >
    <slot></slot>
  </button>
</template>

<style scoped></style>
