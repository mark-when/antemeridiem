<script setup lang="ts">
import SettingsSelect from "./SettingsSelect.vue";
import { useSettingsStore } from "./settingsStore";

const settingsStore = useSettingsStore();
</script>

<template>
  <div class="px-4 flex flex-col w-full gap-2">
    <div class="flex font-bold text-sm">
      <label for="editorKeymap" class="mr-auto">Editor keymap</label
      ><SettingsSelect
        id="editorKeymap"
        v-model="settingsStore.keyboard.defaultKeymap"
      >
        <option value="default">Default</option>
        <option value="emacs">Emacs</option>
        <option value="vim">Vim</option>
        <option value="vscode">VS Code</option>
      </SettingsSelect>
    </div>
    <!-- <div class="">
      <KVTable
        key-name="Key"
        value-name="Command"
        dialog-title="Key binding"
        key-placeholder="Key"
        value-placeholder="Command"
        v-model="a"
      ></KVTable>
    </div> -->
  </div>
</template>

<style scoped></style>
