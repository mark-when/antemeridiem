<script setup lang="ts">
import { usePage } from "@/Pages/composables/usePage";
import { useSettingsStore } from "@/Settings/settingsStore";
import { computed, nextTick } from "vue";
import { EditorSelection } from "@codemirror/state";
import { rangeInText } from "@/EditorOrchestrator/usePageAdjustedRanges";
import type { Eventy } from "@markwhen/parser";
import MenuSpacer from "./MenuSpacer.vue";
import MenuOption from "@/ContextMenu/MenuOption.vue";

const emit = defineEmits<{ (event: "dismiss"): void }>();
const props = defineProps<{ eventy: Eventy }>();

const settings = useSettingsStore();
const { commandRunner, codeMirror } = usePage();

const contextMenuCommands = computed(() => Object.entries(settings.commands));

const runCommand = (c: [string, Record<string, any>]) => {
  const range = rangeInText(props.eventy);
  codeMirror.editorView.value?.dispatch({
    selection: EditorSelection.create([
      EditorSelection.range(range.from, range.to),
    ]),
  });
  nextTick(() => {
    commandRunner.runCommand(c[1].scriptText);
    emit("dismiss");
  });
};
</script>

<template>
  <MenuSpacer
    v-if="contextMenuCommands && contextMenuCommands.length"
  ></MenuSpacer>
  <MenuOption
    v-if="contextMenuCommands && contextMenuCommands.length"
    v-for="command in contextMenuCommands"
    @click="runCommand(command)"
    ><svg
      xmlns="http://www.w3.org/2000/svg"
      class="w-3 h-3 ml-px"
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
        d="M6 4v16a1 1 0 0 0 1.524 .852l13 -8a1 1 0 0 0 0 -1.704l-13 -8a1 1 0 0 0 -1.524 .852z"
        stroke-width="0"
        fill="currentColor"
      ></path></svg
    >{{ command[0] }}</MenuOption
  >
</template>

<style scoped></style>
