<script setup lang="ts">
import { usePageStore } from "@/Pages/pageStore";
import type { PendingPage } from "./src/Page";
import Spinner from "@/utilities/Spinner.vue";
import FileIcon from "@/Drawer/PageButtons/FileIcon.vue";
import EmptyPage from "./EmptyPage/EmptyPage.vue";
import { onMounted } from "vue";
import { get } from "idb-keyval";

const props = defineProps<{ pending: PendingPage }>();
const pageStore = usePageStore();

const load = () => pageStore.load(props.pending);

const hasReadPermission = async (handle: FileSystemHandle) => {
  const query = (handle as any).queryPermission;
  if (!query) {
    return false;
  }
  try {
    const result = await query.call(handle, { mode: "read" } as any);
    return result === "granted";
  } catch (error) {
    console.warn("Permission query failed", error);
    return false;
  }
};

const maybeAutoLoadFileHandle = async () => {
  if (props.pending.storage?.type !== "fileHandle") {
    return;
  }

  const handle = (await get(props.pending.name)) as
    | FileSystemFileHandle
    | undefined;
  if (!handle) {
    return;
  }

  const allowed = await hasReadPermission(handle);
  if (allowed) {
    await load();
  }
};

onMounted(() => {
  void maybeAutoLoadFileHandle();
});
</script>

<template>
  <div
    v-if="pending.error"
    class="h-full w-full flex flex-col gap-4 items-center justify-center rounded-lg bg-white dark:bg-zinc-800 px-6 text-center"
  >
    <p role="alert" class="text-sm text-zinc-600 dark:text-zinc-300">
      {{ pending.error.message || "Could not open this document." }}
    </p>
    <button
      class="px-4 py-2 border rounded text-sm dark:border-zinc-600"
      @click="pageStore.createNew()"
    >
      New local document
    </button>
  </div>
  <EmptyPage v-else-if="!pending.storage"></EmptyPage>
  <div
    class="h-full w-full flex items-center justify-center overflow-hidden dark:bg-zinc-800 bg-white rounded-lg shadow cursor-pointer"
    @click="load"
    v-else-if="pending.storage!.type === 'fileHandle'"
  >
    <div
      class="flex flex-col items-center justify-center gap-2 font-bold cursor"
    >
      <div class="flex flex-row gap-2 items-center">
        <FileIcon :type="`fileHandle`" class="w-4 h-4"></FileIcon
        ><span>{{ pending.name }}</span>
      </div>
      <button class="px-2 py-px border font-sans" @click="load">Open</button>
    </div>
  </div>
  <div
    class="h-full w-full flex items-center justify-center overflow-hidden dark:bg-zinc-800 bg-white rounded-lg dark:border-zinc-600"
    v-else
  >
    <Spinner class="h-5 w-5"></Spinner>
  </div>
</template>

<style scoped></style>
