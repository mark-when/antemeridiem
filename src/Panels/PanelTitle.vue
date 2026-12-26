<script setup lang="ts">
import { computed } from "vue";
import { usePage } from "@/Pages/composables/usePage";
import {
  DraftStorage,
  FileHandleStorage,
  NativeFileStorage,
} from "@/Storage/Storager";
const page = usePage();
const title = computed(() => {
  const storage = page.page.storage;
  if (storage instanceof DraftStorage) return storage.name;
  if (storage instanceof FileHandleStorage) return storage.fileHandle.name;
  if (storage instanceof NativeFileStorage) return storage.name;
  return storage.providerMetadata?.name;
});
</script>
<template>
  <span
    class="max-w-[min(18rem,45vw)] truncate px-1.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300"
    >{{ title }}</span
  >
</template>
