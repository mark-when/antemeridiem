<script setup lang="ts">
import CommandTable from "./CommandTable.vue";
import CommunityCommands from "./CommunityCommands.vue";
import { nextTick, ref, watch } from "vue";
import EditCommandEntryDialog from "./EditCommandEntryDialog.vue";

const showDialog = ref(false);
const editingCommandName = ref<string>();

watch(showDialog, (showing) => {
  if (!showing) {
    editingCommandName.value = undefined;
  }
});

const edit = (prefix: string) => {
  editingCommandName.value = prefix;
  nextTick(() => {
    showDialog.value = true;
  });
};

const createNew = () => {
  showDialog.value = true;
};
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="text-sm text-zinc-500 dark:text-zinc-400 px-4 font-medium">
      <span
        >Commands are custom actions that you can write and run yourself. They
        can be run via the command menu </span
      ><svg
        class="h-3 w-3 inline"
        focusable="false"
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path
          data-v-6a9cc8d3=""
          d="m11.99 18.54-7.37-5.73L3 14.07l9 7 9-7-1.63-1.27-7.38 5.74zM12 16l7.36-5.73L21 9l-9-7-9 7 1.63 1.27L12 16z"
        ></path></svg
      ><span> or the context menu</span
      ><svg
        class="w-3 h-3 inline"
        focusable="false"
        fill="currentColor"
        viewBox="4 2 16 20"
        data-testid="MoreVertIcon"
      >
        <path
          d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"
        ></path></svg
      ><span> next to events in the editor. Read more </span
      ><a
        href="https://docs.markwhen.com/interface/commands.html"
        class="underline"
        target="_blank"
        >here</a
      >.
    </div>
    <div class="flex flex-col gap-1">
      <CommandTable @new="createNew" @edit="edit"></CommandTable>
    </div>
    <CommunityCommands @fork="edit($event)"></CommunityCommands>
    <EditCommandEntryDialog
      v-model="showDialog"
      :command-name="editingCommandName"
    >
    </EditCommandEntryDialog>
  </div>
</template>

<style scoped></style>
