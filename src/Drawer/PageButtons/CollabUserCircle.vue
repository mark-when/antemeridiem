<script setup lang="ts">
import type { CollabUser } from "@/Editor/CodeMirror/collab/collabUser";
defineProps<{ user: CollabUser }>();
</script>

<template>
  <div
    role="img"
    :aria-label="`Collaboration participant ${user.name}`"
    class="h-4 w-4 rounded-full border-2 flex items-center justify-center text-black dark:text-white bg-white dark:bg-zinc-800 shadow-sm"
    :style="{
      borderColor: `rgb(${user.color})`,
      fontSize: '70%',
    }"
  >
    <div
      class="h-full w-full rounded-full flex items-center justify-center"
      :style="{
        backgroundColor: `rgba(${user.color}, 0.3)`,
      }"
    >
      {{ user.name.substring(0, 1) }}
    </div>
  </div>
</template>

<style scoped></style>
