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
      class="peer appearance-none rounded pl-2 pr-8 py-1 bg-mw-elevated text-mw-text font-medium hover:bg-mw-hover disabled:text-mw-text-muted/60"
    >
      <slot></slot>
    </select>
    <ChevronDown
      aria-hidden="true"
      focusable="false"
      class="pointer-events-none absolute right-1 top-1/2 h-4 w-4 -translate-y-1/2 text-mw-text peer-disabled:text-mw-text-muted/60"
    />
  </span>
</template>
