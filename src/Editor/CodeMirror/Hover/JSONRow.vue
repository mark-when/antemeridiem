<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ modelValue: boolean; k: string; v: any }>();
defineEmits<{ (update: "modelValue", collapsed: boolean): void }>();

const expandable = computed(
  () =>
    !!props.v && typeof props.v === "object" && !!Object.keys(props.v).length
);
</script>

<template>
  <button
    class="flex flex-row items-center justify-center"
    @click="$emit('modelValue', !modelValue)"
  >
    <svg
      v-if="expandable"
      xmlns="http://www.w3.org/2000/svg"
      class="h-4 w-4"
      viewBox="0 0 20 20"
      fill="currentColor"
    >
      <path
        v-if="!modelValue"
        fill-rule="evenodd"
        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
        clip-rule="evenodd"
      ></path>
      <path
        v-if="modelValue"
        fill-rule="evenodd"
        d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
        clip-rule="evenodd"
      ></path>
    </svg>
    {{ k }}
  </button>
  <!-- <JSONTree :collapsed="true" :kv="props.kv[key]" v-if="!c"></JSONTree> -->
</template>

<style scoped></style>
