<script setup lang="ts">
import { onMounted } from "vue";
import { clampSidebarWidth, useSidebarStore } from "./sidebarStore";
import SidebarResizeBar from "./SidebarResizeBar.vue";
import { getOptionalApplicationSessionApi } from "@/AppServices/applicationHost";
import { useAppStore } from "@/App/appStore";
import { useWindowChrome } from "@/App/composables/useWindowChrome";

const sidebarStore = useSidebarStore();
const appStore = useAppStore();
onMounted(() => {
  void getOptionalApplicationSessionApi()?.initialize();
});
</script>

<template>
  <div
    class="h-full border-t dark:border-t-zinc-900 border-t-zinc-100 overflow-auto dark:bg-zinc-900 bg-zinc-100"
    :class="{
      'absolute shadow-sm': appStore.isMobile,
    }"
    :style="{
      width: `${clampSidebarWidth(sidebarStore.tempWidth)}px`,
      left: appStore.isMobile ? '2.9rem' : 'unset',
      top: '0px',
      bottom: '0px',
    }"
  >
    <slot></slot>
    <SidebarResizeBar
      v-if="!appStore.isMobile"
      @temp-resize="sidebarStore.tempResizeDiff = $event"
    ></SidebarResizeBar>
  </div>
</template>

<style scoped></style>
