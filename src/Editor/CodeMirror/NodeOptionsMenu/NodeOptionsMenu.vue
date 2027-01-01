<script setup lang="ts">
import MenuOption from "@/ContextMenu/MenuOption.vue";
import { usePage } from "@/Pages/composables/usePage";
import MenuSpacer from "./MenuSpacer.vue";
import { unref } from "vue";
import Commands from "./NodeOptionsCommands.vue";

const { optionsMenu, visualizations, eventDetail, panels } = usePage();

const dismiss = () => {
  optionsMenu.dismiss();
};

// const viewOptions = computed(() =>
//   visualizations.viewOptions.value.filter(({ id }) =>
//     ["markwhen.timeline"].includes(id)
//   )
// );

const showDetail = () => {
  // @ts-ignore
  eventDetail.setDetailEventPath(unref(optionsMenu.path!));
  dismiss();
};

// const jumpTo = (vo: Visualization) => {
//   const jump = () => {
//     const path = optionsMenu.path.value;
//     if (path) {
//       visualizations.jumpToPath(path);
//     }
//     dismiss();
//   };
//   if (!panels.visualizationPanelState.value.visible) {
//     panels.setVisibility("visualization", true);
//   }
//   if (visualizations.selectedViewId.value !== vo.id) {
//     visualizations.selectedViewId.value = vo.id;
//   }
//   nextTick(() => jump());
// };
</script>

<template>
  <Teleport
    :to="optionsMenu.clickingElement.value"
    v-if="optionsMenu.showingMenu.value"
  >
    <div class="fixed inset-0 cursor-default" @click="dismiss"></div>
    <div
      class="node-options-menu absolute font-semibold rounded-lg p-1 border text-sm flex flex-col"
    >
      <MenuOption @click="showDetail"
        ><svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-4 w-4"
          width="40"
          height="40"
          viewBox="0 0 24 24"
          stroke-width="2"
          stroke="currentColor"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
          <path
            d="M4 4m0 2a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2z"
          ></path>
          <path d="M15 4l0 16"></path></svg
        >Open detail</MenuOption
      >
      <MenuSpacer></MenuSpacer>
      <!-- <MenuOption v-for="option in viewOptions" @click="jumpTo(option)">
        <div v-html="option.iconSvg" class="h-4 w-4"></div>
        <span>Show in {{ option.name }}</span>
      </MenuOption> -->
      <Commands :eventy="optionsMenu.node.value!" @dismiss="dismiss"></Commands>
    </div>
  </Teleport>
</template>

<style scoped>
.node-options-menu {
  z-index: 202;
  top: 100%;
  left: 0;
  background-color: var(--mw-dialog-bg, #ffffff);
  color: var(--mw-text-secondary, #3f3f46);
  border-color: var(--mw-border-strong, #d4d4d8);
  box-shadow: var(--mw-shadow-sm, 0 1px 2px rgba(0, 0, 0, 0.06));
  font-family: var(
    --mw-font-ui,
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    Roboto,
    sans-serif
  );
}
</style>
