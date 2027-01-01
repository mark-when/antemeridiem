<script setup lang="ts">
const model = defineModel();
</script>

<template>
  <label class="inline-flex items-center cursor-pointer">
    <input type="checkbox" value="" class="sr-only peer" v-model="model" />
    <div
      class="relative bg-mw-active w-7 h-4 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:rtl:after:-translate-x-full peer-checked:after:border-mw-border after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-mw-primary after:border-mw-border-strong after:border after:rounded-full after:h-3 after:w-3 after:transition-all border-mw-border-strong peer-checked:bg-mw-accent"
    ></div>
  </label>
</template>

<style scoped></style>
