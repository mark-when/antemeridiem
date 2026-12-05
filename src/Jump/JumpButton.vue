<script setup lang="ts">
import { ref } from "vue";
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import CommandBarButton from "@/Editor/CommandBar/CommandBarButton.vue";
import { usePage } from "@/Pages/composables/usePage";

const { jump } = usePage();

const jumpToRange = () => {
  jump.setShowJumpDialog(true);
};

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
  <UTooltip text="Search" arrow>
    <CommandBarButton @click="jumpToRange" title="Search">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="w-4 h-4 py-px"
        width="40"
        height="40"
        viewBox="0 0 24 24"
        stroke-width="3"
        stroke="currentColor"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
        <circle cx="10" cy="10" r="7"></circle>
        <line x1="21" y1="21" x2="15" y2="15"></line>
      </svg>
    </CommandBarButton>
  </UTooltip>
</template>

<style scoped></style>
./jump
