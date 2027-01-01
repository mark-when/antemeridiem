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
      <SettingsSubHeader v-if="title" :paid="paid" class="px-mw-dialog-double">{{
        title
      }}</SettingsSubHeader>
      <slot name="title"></slot>
      <div
        v-if="subtitle"
        class="text-xs text-mw-text-muted px-mw-dialog-double"
      >
        {{ subtitle }}
      </div>
    </div>
    <div
      class="p-mw-dialog mx-mw-dialog rounded-lg bg-mw-elevated border border-mw-border-subtle flex flex-col gap-2"
    >
      <slot></slot>
    </div>
  </div>
</template>
