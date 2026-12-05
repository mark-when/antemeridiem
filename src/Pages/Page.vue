<script setup lang="ts">
import Panels from "@/Panels/Panels.vue";
import type { Page } from "./src/Page";
import { usePageHead } from "@/Pages/composables/usePageHead";
import { useProvidePage } from "./composables/useProvidePage";

const props = defineProps<{ page: Page }>();
const { markwhen } = useProvidePage(props.page);

usePageHead(markwhen.markwhen);
</script>

<template>
  <Panels />
</template>

<style scoped></style>
