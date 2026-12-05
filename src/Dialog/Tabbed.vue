<script setup lang="ts">
import OverflowShadowContainer from "@/Storage/OverflowShadowContainer.vue";
</script>

<template>
  <div class="tabbed overflow-hidden h-full">
    <OverflowShadowContainer
      class="tabs draggable"
      style="overflow: auto"
      inner-div-classes="noScrollBar snap-x snap-mandatory lg:snap-y ml-2 lg:ml-0"
    >
      <div
        class="flex flex-row lg:flex-col font-bold dark:border-zinc-900 noScrollBar gap-1"
      >
        <slot name="tabs" />
      </div>
    </OverflowShadowContainer>
    <OverflowShadowContainer
      class="tabContent"
      style="height: 100%; position: relative;"
      inner-div-classes="pt-2 lg:pt-0"
    >
      <slot name="tabContent" />
    </OverflowShadowContainer>
  </div>
</template>

<style scoped>
.tabbed {
  display: grid;
  grid-template-areas: "tabs tabContent";
  grid-template-rows: 1fr;
  grid-template-columns: 12rem minmax(0, 1fr);
}

@media (max-width: 1024px) {
  .tabbed {
    display: grid;
    grid-template-areas:
      "tabs"
      "tabContent";
    grid-template-rows: auto 1fr;
    grid-template-columns: 1fr;
  }
}

.tabs {
  grid-area: tabs;
}

.tabContent {
  grid-area: tabContent;
  overflow: hidden;
  min-height: 0; /* This is crucial for grid layouts to respect container height */
  max-height: 100%;
}
</style>
