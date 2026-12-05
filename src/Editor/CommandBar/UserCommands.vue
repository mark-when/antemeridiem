<script setup lang="ts">
import { computed, ref, nextTick } from "vue";
import { useSettingsStore } from "@/Settings/settingsStore";
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import { usePageStore } from "@/Pages/pageStore";
import EditCommandEntryDialog from "@/Commands/EditCommandEntryDialog.vue";
import SidebarButton from "@/Drawer/SidebarButton.vue";
import MenuOption from "@/ContextMenu/MenuOption.vue";
import MenuSpacer from "../CodeMirror/NodeOptionsMenu/MenuSpacer.vue";
import ContextMenu from "@/ContextMenu/ContextMenu.vue";

const pageStore = usePageStore();
const settingsStore = useSettingsStore();

const commands = computed(() =>
  Object.entries(settingsStore.commands).sort((a, b) =>
    a[0].localeCompare(b[0]),
  ),
);
const communityCommands = computed(() =>
  Object.entries(settingsStore.communityCommands).sort((a, b) =>
    a[0].localeCompare(b[0]),
  ),
);
const runCommand = (c: string) => {
  pageStore.activePageState?.commandRunner.runCommand(c);
  dismiss();
};
const goToCommands = () => {
  settingsStore.showingDialog = true;
  dismiss();
};

const hovering = ref(false);
const { canHover } = useIsTouchscreen();

const events = canHover.value
  ? {
      mouseover: () => {
        hovering.value = true;
      },
      mouseleave: () => {
        hovering.value = false;
      },
    }
  : {};

const commandToEdit = ref();
const showDialog = ref(false);
const editCommand = (commandName: string) => {
  showDialog.value = true;
  commandToEdit.value = commandName;
  nextTick(() => {
    dismiss();
  });
};

const showingCommandMenu = ref(false);
const showCommandMenu = () => {
  if (!commands.value.length && !communityCommands.value.length) {
    goToCommands();
  } else {
    showingCommandMenu.value = true;
  }
};
const dismiss = () => {
  showingCommandMenu.value = false;
};
</script>

<template>
  <div class="relative">
    <SidebarButton title="Commands" :selected="false" @click="showCommandMenu"
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="-2 -2 28 28"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="h-5 w-5"
      >
        <path
          d="m16.02 12 5.48 3.13a1 1 0 0 1 0 1.74L13 21.74a2 2 0 0 1-2 0l-8.5-4.87a1 1 0 0 1 0-1.74L7.98 12"
        />
        <path
          d="M13 13.74a2 2 0 0 1-2 0L2.5 8.87a1 1 0 0 1 0-1.74L11 2.26a2 2 0 0 1 2 0l8.5 4.87a1 1 0 0 1 0 1.74Z"
        /></svg
    ></SidebarButton>
    <EditCommandEntryDialog
      v-model="showDialog"
      :command-name="commandToEdit"
    ></EditCommandEntryDialog>
    <ContextMenu v-model="showingCommandMenu" :style="{ left: '100%' }">
      <div class="flex flex-row-items-center" v-for="command in commands">
        <MenuOption @click="runCommand(command[1].scriptText)" class="grow"
          ><svg
            xmlns="http://www.w3.org/2000/svg"
            class="w-3 h-3"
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
        <MenuOption class="ml-auto" @click="editCommand(command[0])"
          ><svg
            class="h-3 w-3"
            focusable="false"
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="currentColor"
          >
            <path
              d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"
            ></path></svg
        ></MenuOption>
      </div>
      <MenuSpacer
        v-if="commands.length && communityCommands.length"
      ></MenuSpacer>
      <template v-if="communityCommands.length">
        <MenuOption
          @click="runCommand(com[1].script)"
          class="grow"
          v-for="com in communityCommands"
          ><svg
            xmlns="http://www.w3.org/2000/svg"
            class="w-3 h-3"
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
          >{{ com[0] }}</MenuOption
        >
      </template>
      <MenuSpacer
        v-if="commands.length || communityCommands.length"
      ></MenuSpacer>
      <MenuOption @click="goToCommands">Commands...</MenuOption></ContextMenu
    >
  </div>
</template>

<style scoped>
.hintRight.v-enter-active,
.hintRight.v-leave-active {
  transition:
    opacity 0.15s ease-in-out,
    transform 0.15s ease-in-out;
  transform: translateX(calc(100%)) !important;
}

.hintRight.v-enter-from,
.hintRight.v-leave-to {
  transition:
    opacity 0.15s ease-in-out,
    transform 0.15s ease-in-out;
  opacity: 0;
  transform: translateX(calc(100% + 4px)) !important;
}

.hintTop.v-enter-active,
.hintTop.v-leave-active {
  transition:
    opacity 0.15s ease-in-out,
    transform 0.15s ease-in-out;
  transform: translateY(calc(-100%)) !important;
}

.hintTop.v-enter-from,
.hintTop.v-leave-to {
  transition:
    opacity 0.15s ease-in-out,
    transform 0.15s ease-in-out;
  opacity: 0;
  transform: translateY(calc(-100% + 4px)) !important;
}
</style>
