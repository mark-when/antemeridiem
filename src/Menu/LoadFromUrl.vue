<script setup lang="ts">
import { useStorageStore } from "@/Storage/storageStore";
import { ref } from "vue";
import { useRouter } from "vue-router";

const router = useRouter();
const storageStore = useStorageStore();

const submit = () => {
  router.push(`#from=${url.value}`);
  storageStore.showingOpenDialog = false;
};
const url = ref("");
</script>

<template>
  <div class="gap-2 flex flex-col overflow-auto shrink-0">
    <div class="px-2 py-2 bg-theme-50 dark:bg-theme-900/25">
      <form @submit.prevent="submit" class="">
        <input
          type="string"
          class="w-full py-1 px-2 rounded-sm dark:bg-zinc-900 font-medium"
          placeholder="https://raw.githubusercontent.com/..."
          v-model="url"
        />
        <button
          :disabled="!url"
          class="my-1 border-2 dark:border-zinc-700 flex flex-row items-center md:px-2 md:py-0 px-1 rounded-sm bg-zinc-50 hover:bg-zinc-100 transition dark:bg-zinc-800 tagButton font-bold text-sm lg:text-base dark:hover:bg-zinc-900"
        >
          Load
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped></style>
