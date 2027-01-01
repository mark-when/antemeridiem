<script setup lang="ts">
const model = defineModel();
defineOptions({ inheritAttrs: false });
</script>

<template>
  <label class="inline-flex items-center cursor-pointer">
    <input
      type="checkbox"
      class="sr-only peer"
      v-model="model"
      v-bind="$attrs"
    />
    <div
      class="relative w-11 h-6 bg-mw-active peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:rtl:after:-translate-x-full peer-checked:after:border-mw-primary after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-mw-primary after:border-mw-border-strong after:border after:rounded-full after:h-5 after:w-5 after:transition-all border-mw-border-strong peer-checked:bg-mw-accent"
    ></div>
  </label>
</template>

<style scoped></style>
