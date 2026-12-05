<script setup lang="ts" generic="T extends string | number">
import { ChevronDown } from "lucide-vue-next";

defineOptions({ inheritAttrs: false });
const model = defineModel<T>({ required: true });
</script>

<template>
  <span class="relative inline-flex">
    <select
      v-model="model"
      v-bind="$attrs"
      class="peer appearance-none rounded pl-2 pr-8 py-1 bg-zinc-100 font-medium hover:bg-white disabled:text-zinc-400 dark:bg-zinc-700 dark:text-white dark:hover:bg-zinc-600 dark:disabled:text-zinc-500"
    >
      <slot></slot>
    </select>
    <ChevronDown
      aria-hidden="true"
      focusable="false"
      class="pointer-events-none absolute right-1 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-800 peer-disabled:text-zinc-400 dark:text-white dark:peer-disabled:text-zinc-500"
    />
  </span>
</template>
