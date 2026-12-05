<script setup lang="ts">
const model = defineModel();
</script>

<template>
  <label class="inline-flex items-center cursor-pointer">
    <input type="checkbox" value="" class="sr-only peer" v-model="model" />
    <div
      class="relative bg-zinc-400 w-7 h-4 peer-focus:outline-hidden rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full peer-checked:rtl:after:-translate-x-full peer-checked:after:border-zinc-200 after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-zinc-200 after:border-zinc-400 after:border after:rounded-full after:h-3 after:w-3 after:transition-all dark:border-zinc-600 peer-checked:bg-zinc-500"
    ></div>
  </label>
</template>

<style scoped></style>
