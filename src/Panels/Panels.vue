<script setup lang="ts">
import { computed, ref, watch } from "vue";
import EditorPanel from "../Sidebar/EditorPanel.vue";
import Dialogs from "@/Dialogs/Dialogs.vue";
import VisualizationPanel from "./VisualizationPanel.vue";
import { usePage } from "@/Pages/composables/usePage";

const page = usePage();
const isMarkwhenFile = computed(
  () => ((page.page.storage as any).fileType ?? "markwhen") === "markwhen",
);
const editorVisible = computed(
  () => !isMarkwhenFile.value || page.panels.editorPanelState.value.visible,
);
const visualizationsVisible = computed(
  () =>
    page.panels.visualizationPanelState.value.visible &&
    isMarkwhenFile.value,
);

const visible = ref(page.panels.panels.value.filter((p) => p.visible));
watch(
  page.panels.panels,
  (p) => {
    visible.value = p.filter((panel) => panel.visible);
  },
  { deep: true }
);
</script>

<template>
  <div
    class="flex flex-row w-full h-full overflow-hidden relative dark:bg-zinc-800 rounded-lg shadow-xs"
    ref="panelContainer"
  >
    <EditorPanel v-show="editorVisible" />
    <VisualizationPanel v-show="visualizationsVisible"></VisualizationPanel>
    <Dialogs />
  </div>
</template>

<style scoped></style>
