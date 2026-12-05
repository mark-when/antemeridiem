<script setup lang="ts">
import { productUi } from "@/ProductPackages/productComposition";
import { computed, ref } from "vue";
import { useDraftsStore } from "./draftsStore";

const draftsStore = useDraftsStore();
const showShare = ref(false);

const canShare = computed(() => {
  return !!productUi.shareDialog;
});
</script>

<template>
  <div class="flex flex-col pl-3 gap-2">
    <div class="flex">
      <button
        class="border-2 dark:border-zinc-700 flex flex-row gap-2 items-center md:px-2 md:py-0 px-1 rounded-sm bg-zinc-50 hover:bg-zinc-100 transition dark:bg-zinc-800 tagButton font-bold text-sm lg:text-base dark:hover:bg-zinc-900"
        @click="draftsStore.showingDialog = true"
      >
        <svg
          class="h-4 w-4"
          focusable="false"
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="currentColor"
          tabindex="-1"
        >
          <path
            d="M19.35 10.04C18.67 6.59 15.64 4 12 4c-1.48 0-2.85.43-4.01 1.17l1.46 1.46C10.21 6.23 11.08 6 12 6c3.04 0 5.5 2.46 5.5 5.5v.5H19c1.66 0 3 1.34 3 3 0 1.13-.64 2.11-1.56 2.62l1.45 1.45C23.16 18.16 24 16.68 24 15c0-2.64-2.05-4.78-4.65-4.96zM3 5.27l2.75 2.74C2.56 8.15 0 10.77 0 14c0 3.31 2.69 6 6 6h11.73l2 2L21 20.73 4.27 4 3 5.27zM7.73 10l8 8H6c-2.21 0-4-1.79-4-4s1.79-4 4-4h1.73z"
          ></path></svg
        >New offline
      </button>
    </div>
    <div class="flex" v-if="productUi.shareDialog">
      <button
        class="border-2 dark:border-zinc-700 flex flex-row gap-2 items-center md:px-2 md:py-0 px-1 rounded-sm bg-zinc-50 hover:bg-zinc-100 transition dark:bg-zinc-800 tagButton font-bold text-sm lg:text-base dark:hover:bg-zinc-900 disabled:text-zinc-400"
        @click="showShare = true"
        :disabled="!canShare"
      >
        <svg
          class="h-4 w-4"
          focusable="false"
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="currentColor"
          tabindex="-1"
        >
          <path
            d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z"
          ></path></svg
        >New shared<span
          v-if="!canShare"
          class="flex flex-row items-center justify-center"
          >(<svg
            class="h-4 w-4"
            focusable="false"
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path
              d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"
            ></path></svg
          >Subscribers)</span
        ><span v-else>...</span>
      </button>
    </div>
    <component
      :is="productUi.shareDialog"
      v-if="productUi.shareDialog"
      v-model="showShare"
      :is-new="true"
    />
  </div>
</template>

<style scoped></style>
