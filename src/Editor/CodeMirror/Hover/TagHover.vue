<script setup lang="ts">
import JSONTree from "./JSONTree.vue";
const props = defineProps<{ tagName: string; headerEntry: any }>();
</script>

<template>
  <JSONTree :collapsed="false" :kv="headerEntry"></JSONTree>
</template>

<style scoped></style>
