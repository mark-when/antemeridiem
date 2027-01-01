<script setup lang="ts">
import { useSettingsStore } from "./settingsStore";
import KVTable from "./KVTable.vue";
import { DateTime } from "luxon";

const settingsStore = useSettingsStore();
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="text-sm text-mw-text-muted px-4">
      Snippets let you define completions that activate while you type. Read
      more
      <a
        href="https://docs.markwhen.com/interface/snippets.html"
        class="underline"
        target="_blank"
        >here</a
      >.
    </div>
    <KVTable
      v-model="settingsStore.snippets"
      key-name="Prefix"
      key-placeholder="prefix"
      value-placeholder="template"
      value-name="Snippet"
      dialog-title="Snippet"
      v-slot="slotProps"
      >
      </KVTable
    >
  </div>
</template>

<style scoped></style>
