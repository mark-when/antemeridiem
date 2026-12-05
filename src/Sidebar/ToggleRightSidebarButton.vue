<script setup lang="ts">
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import { ref } from "vue";
import { useSidebarStore } from "./sidebarStore";

const sidebarStore = useSidebarStore();

const toggleSidebar = () => {
  sidebarStore.toggleRight();
  hovering.value = false;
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
  <UTooltip text="Toggle sidebar" arrow>
    <button
      aria-label="Toggle right sidebar"
      v-on="events"
      :selected="false"
      class="tsb h-7 w-8 p-0 inline-flex items-center justify-center text-zinc-500 dark:text-zinc-400 border-transparent focus:border-transparent focus:ring-0 rounded-sm active:text-zinc-800 dark:active:text-zinc-200"
      :class="{
        'bg-zinc-200 dark:bg-zinc-800': hovering,
        'dark:bg-zinc-900': !hovering
      }"
      @click="toggleSidebar"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="-1 -1 26 26"
        fill="none"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="h-5 w-5"
      >
        <path
          d="M21 3H3C1.89543 3 1 3.89543 1 5V19C1 20.1046 1.89543 21 3 21H21C22.1046 21 23 20.1046 23 19V5C23 3.89543 22.1046 3 21 3Z"
        ></path>
        <path d="M14 4V20"></path>
        <path d="M17 7H20"></path>
        <path d="M17 10H20"></path>
        <path d="M17 13H20"></path>
      </svg></button
  ></UTooltip>
</template>

<style scoped>
.tsb {
  app-region: no-drag;
  -webkit-app-region: no-drag;
}
</style>
