<script setup lang="ts">
import type { StorageType } from "@/Storage/Storager";

defineProps<{ type?: StorageType }>();
</script>

<template>
  <svg
    v-if="type === 'draft'"
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="lucide lucide-save-off-icon lucide-save-off"
  >
    <path d="M13 13H8a1 1 0 0 0-1 1v7" />
    <path d="M14 8h1" />
    <path d="M17 21v-4" />
    <path d="m2 2 20 20" />
    <path
      d="M20.41 20.41A2 2 0 0 1 19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 .59-1.41"
    />
    <path d="M29.5 11.5s5 5 4 5" />
    <path d="M9 3h6.2a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V15" />
  </svg>
  <svg
    v-else-if="type === 'collab'"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="1 0 26 26"
    fill="currentColor"
  >
    <path d="M 6 1 A 1 1 90 0 0 6 8 H 6 A 2 2 90 1 0 6 1 H 6 Z"></path>
    <path d="M 6 10 A 2 2 90 0 0 6 16 H 20 A 2 2 90 0 0 20 10 H 6 Z"></path>
    <path d="M 15 18 A 2 2 90 1 0 15 24 H 22 A 1 1 0 0 0 22 18 H 15 Z"></path>
  </svg>
  <svg
    v-else
    focusable="false"
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="currentColor"
    tabindex="-1"
  >
    <path
      data-v-c1b149f5=""
      d="M8 16h8v2H8zm0-4h8v2H8zm6-10H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11z"
    ></path>
  </svg>
</template>

<style scoped></style>
