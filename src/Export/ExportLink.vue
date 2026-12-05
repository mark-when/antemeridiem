<script setup lang="ts">
import { computed, ref } from "vue";

defineProps<{ href: string; icon: string; display: string }>();
const emit = defineEmits<{ (event: "copied"): void }>();

const copied = ref(false);
const copyLink = (link: string) => {
  navigator.clipboard
    .writeText(link)
    .then(() => {
      copied.value = true;
      setTimeout(() => {
        copied.value = false;
      }, 3000);
      emit("copied");
    })
    .catch(console.error);
};

const copyButtonText = computed(() => {
  return copied.value ? "Copied" : "Copy";
});
</script>

<template>
  <div class="flex gap-1 items-center group">
    <a
      :href="href"
      target="_blank"
      class="grow text-ellipsis overflow-hidden underline flex flex-row items-center gap-2 rounded-sm px-2 dark:bg-zinc-950 dark:hover:bg-zinc-800 dark:text-white font-medium hover:bg-zinc-100 bg-white disabled:text-zinc-400 dark:disabled:text-zinc-500 px-2 py-2"
    >
      <div v-html="icon"></div>
      <span
        style="text-overflow: ellipsis; white-space: pre; overflow: hidden"
        >{{ display }}</span
      >
    </a>
    <button
      class="flex group-hover:flex flex-row items-center gap-2 rounded-sm dark:bg-zinc-950 dark:hover:bg-zinc-800 dark:text-white font-medium hover:bg-zinc-100 bg-white disabled:text-zinc-400 dark:disabled:text-zinc-500 px-2 py-2"
      @click="copyLink(`https://meridiem.markwhen.com${href}`)"
      :class="{
        'md:hidden': !copied,
        flex: copied,
      }"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="h-4 w-4"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        stroke-width="2"
        v-if="!copied"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
        /></svg
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="h-4 w-4"
        v-if="copied"
      >
        <path d="M20 6 9 17l-5-5" /></svg
      >{{ copyButtonText }}
    </button>
  </div>
</template>

<style scoped></style>
