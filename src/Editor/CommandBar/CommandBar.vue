<script setup lang="ts">
import CommandBarButtonGroup from "./CommandBarButtonGroup.vue";
import CollapseButtons from "./CollapseButtons.vue";
import TimedInsertionButtons from "./TimedInsertionButtons.vue";
import UploadImagesButton from "./UploadImagesButton.vue";
import SaveButton from "./SaveButton.vue";

defineProps<{ enabled: boolean }>();
</script>

<template>
  <div
    class="flex flex-row text-sm gap-2 noScrollBar font-medium font-sans w-full"
  >
    <div class="flex flex-row overflow-scroll gap-2 noScrollBar"></div>
  </div>
</template>

<style scoped></style>
