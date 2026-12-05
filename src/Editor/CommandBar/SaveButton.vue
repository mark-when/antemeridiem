<script setup lang="ts">
import { usePage } from "@/Pages/composables/usePage";
import { usePageStore } from "@/Pages/pageStore";
import { ref, watch, unref } from "vue";
import CommandBarButton from "./CommandBarButton.vue";
import CommandBarButtonGroup from "./CommandBarButtonGroup.vue";
import Spinner from "@/utilities/Spinner.vue";
import { useSettingsStore } from "@/Settings/settingsStore";
import { saveDocumentText } from "@/Documents/documentApiForStorage";

const settingsStore = useSettingsStore();
const pageStore = usePageStore();
const { page, codeMirror } = usePage();

const displayState = ref<"saved" | "saving" | "dirty" | "error" | "loading">(
  "saved",
);

let savingTimer = null;
watch(
  () => pageStore.pageStates[page.id]?.storage.saveState,
  // @ts-ignore
  (
    state: "saving" | "error" | "saved" | "dirty" | "loading",
    prevState: "saving" | "error" | "saved" | "dirty" | "loading",
  ) => {
    if (state === "saving") {
      displayState.value = "saving";
      savingTimer = setTimeout(() => {
        // @ts-ignore
        displayState.value = pageStore.pageStates[page.id]?.storage.saveState;
      }, 200);
    } else if (prevState === "dirty" && state === "saved") {
      // Show saving even though we were too fast to actually show it
      displayState.value = "saving";
      savingTimer = setTimeout(() => {
        // @ts-ignore
        displayState.value = pageStore.pageStates[page.id]?.storage.saveState;
      }, 200);
    } else {
      displayState.value = state;
    }
  },
);

const save = () => {
  const string = unref(codeMirror.editorView)?.state.doc.toString();
  if (string) {
    // Saving flushes the current editor/session; extensions only receive the
    // revision-checked document transform API.
    void saveDocumentText(page.storage, string);
  }
};
</script>

<template>
  <CommandBarButtonGroup>
    <CommandBarButton
      @click="save"
      class="items-center"
      v-if="!settingsStore.autosave"
    >
      <svg
        v-if="displayState === 'saved' || displayState === 'dirty'"
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="md:h-4 md:w-4 h-5 w-5 p-px"
      >
        <path
          d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"
        />
        <path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7" />
        <path d="M7 3v4a1 1 0 0 0 1 1h7" />
      </svg>
      <div
        class="md:h-4 md:w-4 h-5 w-5 flex items-center justify-center"
        v-if="displayState === 'saving' || displayState === 'loading'"
      >
        <Spinner class="h-3 w-3"></Spinner>
      </div>
      <span class="hidden md:block">Save</span>
    </CommandBarButton>
  </CommandBarButtonGroup>
</template>

<style scoped></style>
