<script setup lang="ts">
import { computed } from "vue";
import Panel from "@/Panels/Panel.vue";
import CodeMirror from "@/Editor/CodeMirror/CodeMirror.vue";
import { productUi } from "@/ProductPackages/productComposition";
import CommandBarButton from "@/Editor/CommandBar/CommandBarButton.vue";
import { usePage } from "@/Pages/composables/usePage";

const page = usePage();
const { panels } = page;
const fileType = computed(
  () => (page.page.storage as any).fileType ?? "markwhen",
);
const hasEditorOverlay = computed(
  () => productUi.hasEditorOverlay?.(page.page.id),
);
const supportsPreview = computed(() => fileType.value === "markwhen");
const switchTooltip = computed(() =>
  fileType.value === "markwhen" ? "Timeline view" : "Preview",
);

const switchView = () => {
  if (!supportsPreview.value) {
    return;
  }
  const ps = panels.panelState.value;
  if (ps("editor").visible) {
    panels.setVisibility("visualization", true);
  } else {
    panels.setVisibility("editor", true);
  }
};
</script>

<template>
  <Panel :name="'editor'" data-mw-region="editor">
    <template #right>
      <UTooltip v-if="supportsPreview" arrow :text="switchTooltip">
        <command-bar-button :aria-label="switchTooltip" @click="switchView">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            class="h-4 w-4"
          >
            <path
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linejoin="round"
              stroke-linecap="round"
              d="M 8 12 h 11 L 19 13 L 8 13 Z M 12 18 h 8 L 20 19 L 12 19 Z Z M 5 6 L 8 6 L 8 7 L 5 7 Z"
            ></path>
          </svg>
        </command-bar-button>
      </UTooltip>
    </template>
    <div
      class="w-full bg-mw-primary h-full flex flex-col relative overflow-auto noScrollBar"
      ref="codemirrorScrollElement"
    >
      <component :is="productUi.editorOverlay" v-if="hasEditorOverlay && productUi.editorOverlay" class="grow" />
      <template v-else>
        <CodeMirror class="grow" />
        <component :is="productUi.editorUpload" v-if="productUi.editorUpload" />
      </template>
    </div>
  </Panel>
</template>

<style scoped></style>
