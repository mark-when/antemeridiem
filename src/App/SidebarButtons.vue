<script setup lang="ts">
import { useChromeLayout } from "./composables/useChromeLayout";
import ToggleSidebarButton from "@/Sidebar/ToggleSidebarButton.vue";
import ToggleRightSidebarButton from "@/Sidebar/ToggleRightSidebarButton.vue";

const {
  appChromeControlsStyle,
  leftSidebarToggleSlotStyle,
  rightSidebarToggleSlotStyle,
} = useChromeLayout();
</script>

<template>
  <div
    class="absolute inset-x-0 pointer-events-none z-40 hidden md:block sidebarButtonsOverlay"
    :style="appChromeControlsStyle"
  >
    <div
      class="h-full absolute flex items-center justify-center sidebarButtonSlot"
      :style="leftSidebarToggleSlotStyle"
    >
      <ToggleSidebarButton class="pointer-events-auto" />
    </div>
    <div
      class="h-full absolute flex items-center justify-center sidebarButtonSlot"
      :style="rightSidebarToggleSlotStyle"
    >
      <ToggleRightSidebarButton class="pointer-events-auto" />
    </div>
  </div>
</template>

<style scoped>
.sidebarButtonsOverlay {
  app-region: drag;
  -webkit-app-region: drag;
}

.sidebarButtonSlot {
  app-region: no-drag;
  -webkit-app-region: no-drag;
  pointer-events: auto;
}

.sidebarButtonSlot :deep(*) {
  app-region: no-drag;
  -webkit-app-region: no-drag;
}
</style>
