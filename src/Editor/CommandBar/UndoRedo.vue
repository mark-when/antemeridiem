<script setup lang="ts">
import { usePage } from "@/Pages/composables/usePage";
import CommandBarButton from "./CommandBarButton.vue";
import CommandBarButtonGroup from "./CommandBarButtonGroup.vue";
import { undo as undoCommand, redo as redoCommand } from "@codemirror/commands";

const { codeMirror } = usePage();
const undo = () => {
  codeMirror.editorView.value && undoCommand(codeMirror.editorView.value);
};
const redo = () =>
  codeMirror.editorView.value && redoCommand(codeMirror.editorView.value);
</script>

<template>
  <CommandBarButtonGroup>
    <CommandBarButton title="Undo" @click.stop="undo"
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="md:h-4 md:w-4 h-5 w-5"
      >
        <path d="M3 7v6h6" />
        <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" /></svg
    ></CommandBarButton>
    <CommandBarButton title="Redo" @click.stop="redo">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="md:h-4 md:w-4 h-5 w-5"
      >
        <path d="M21 7v6h-6" />
        <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7" />
      </svg>
    </CommandBarButton>
  </CommandBarButtonGroup>
</template>

<style scoped></style>
