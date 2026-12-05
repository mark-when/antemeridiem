<script setup lang="ts">
import { ref, watch } from "vue";
import CommunityCommandVue from "./CommunityCommand.vue";
import type { CommunityCommand } from "./commands.types";
import PreviewCommandDialog from "./PreviewCommandDialog.vue";
import { useSettingsStore } from "@/Settings/settingsStore";

const emit = defineEmits<{ (event: "fork", commandId: string): void }>();

const settingsStore = useSettingsStore();
const showingPreviewDialog = ref(false);
const previewCommand = ref<CommunityCommand>();
const preview = (c: CommunityCommand) => {
  previewCommand.value = c;
  showingPreviewDialog.value = true;
};

const fork = () => {
  if (!previewCommand.value) {
    return;
  }
  let i = 0;
  let name = previewCommand.value.name;
  while (settingsStore.commands[name] && i < 10) {
    name += " copy";
    i++;
  }
  settingsStore.commands = {
    ...settingsStore.commands,
    [name]: {
      scriptText: previewCommand.value.script,
    },
  };
  emit("fork", name);
};
</script>

<template>
  <div class="flex flex-col gap-1">
    <a
      class="font-bold dark:text-zinc-100 mx-4 hover:underline flex items-center gap-1 text-sm"
      href="https://github.com/mark-when/commands"
      target="_blank"
      >Community Commands
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        class="h-3 w-3"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
        ></path></svg
    ></a>
    <div class="grid mx-2 gap-2 lg:grid-cols-2">
      <CommunityCommandVue
        :command="command"
        v-for="command in settingsStore.loadedCommunityCommands"
        @preview="preview(command)"
      ></CommunityCommandVue>
    </div>
    <PreviewCommandDialog
      v-model="showingPreviewDialog"
      :showing="showingPreviewDialog"
      :previewCommand="previewCommand"
      @fork="fork"
    ></PreviewCommandDialog>
  </div>
</template>

<style scoped></style>
