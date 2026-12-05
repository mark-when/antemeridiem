<script setup lang="ts">
import SettingsSubHeader from "./SettingsSubHeader.vue";

const props = defineProps<{
  title?: string;
  subtitle?: string;
  paid?: boolean;
}>();
</script>
<template>
  <div class="flex flex-col gap-1">
    <div class="flex flex-col" v-if="title || subtitle || $slots.title">
      <SettingsSubHeader v-if="title" :paid="paid" class="px-4">{{
        title
      }}</SettingsSubHeader>
      <slot name="title"></slot>
      <div
        v-if="subtitle"
        class="text-xs text-zinc-400 dark:text-zinc-500 px-4"
      >
        {{ subtitle }}
      </div>
    </div>
    <div
      class="p-2 mx-2 rounded-lg bg-zinc-50 border border-zinc-100 dark:bg-zinc-900/50 dark:border-zinc-700/50 flex flex-col gap-2"
    >
      <slot></slot>
    </div>
  </div>
</template>
