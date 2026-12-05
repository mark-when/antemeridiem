<script setup lang="ts">
import { useOpenFile } from "@/Sidebar/composables/useOpenFile";

const { openFile } = useOpenFile();
</script>

<template>
  <div class="flex flex-row pl-3">
    <button
      @click="openFile"
      class="border-2 dark:border-zinc-700 flex flex-row items-center mr-2 md:px-2 md:py-0 px-1 rounded-sm bg-zinc-50 hover:bg-zinc-100 transition dark:bg-zinc-800 tagButton font-bold text-sm lg:text-base dark:hover:bg-zinc-900"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 20 20"
        fill="currentColor"
        class="w-4 h-4 mr-2"
      >
        <path
          d="M4.75 3A1.75 1.75 0 003 4.75v2.752l.104-.002h13.792c.035 0 .07 0 .104.002V6.75A1.75 1.75 0 0015.25 5h-3.836a.25.25 0 01-.177-.073L9.823 3.513A1.75 1.75 0 008.586 3H4.75zM3.104 9a1.75 1.75 0 00-1.673 2.265l1.385 4.5A1.75 1.75 0 004.488 17h11.023a1.75 1.75 0 001.673-1.235l1.384-4.5A1.75 1.75 0 0016.896 9H3.104z"
        />
      </svg>
      Open
    </button>
  </div>
</template>

<style scoped></style>
