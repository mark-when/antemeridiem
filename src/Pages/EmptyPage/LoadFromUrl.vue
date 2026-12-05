<script setup lang="ts">
import { ref } from "vue";
import { useStorageStore } from "@/Storage/storageStore";
import { useRouter } from "vue-router";
import { loadFromUrl } from "@/Storage/loadFromUrl";
import { useDraftsStore } from "@/Storage/draftsStore";
import { usePageStore } from "../pageStore";
import { PendingPage } from "../src/Page";

const router = useRouter();
const pageStore = usePageStore();

const url = ref<string>();
const submit = () => {
  if (!url.value) {
    return;
  }
  const loader = loadFromUrl(url.value);
  const { name, ...rest } = loader;
  pageStore.replaceActivePage(new PendingPage(name, rest));
};
</script>

<template>
  <div
    class="px-4 py-2 border font-medium font-sans shrink-0 text-sm dark:border-zinc-600 flex flex-row items-center gap-2 dark:disabled:text-zinc-500 disabled:text-zinc-400"
  >
    <span class="">Load from url:</span>
    <form
      action=""
      class="flex flex-row items-center gap-2"
      @submit.prevent="submit"
    >
      <input
        type="text"
        class="dark:bg-zinc-900 rounded-sm px-1"
        placeholder="markwhen.com/..."
        v-model="url"
      />
      <button :disabled="!url">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="w-5 h-5"
          width="40"
          height="40"
          viewBox="0 0 24 24"
          stroke-width="3"
          stroke="currentColor"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
          <path d="M5 12l14 0"></path>
          <path d="M13 18l6 -6"></path>
          <path d="M13 6l6 6"></path>
        </svg>
      </button>
    </form>
  </div>
</template>

<style scoped></style>
