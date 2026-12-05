<script setup lang="ts">
import { acceptedMimeTypes, useUpload } from "@/AppServices/mediaUpload";
import { useFileDialog } from "@vueuse/core";
import { watch } from "vue";
import CommandBarButton from "./CommandBarButton.vue";
import Spinner from "@/utilities/Spinner.vue";

const props = defineProps<{ enabled: boolean }>();

const { files, open, reset } = useFileDialog({
  accept: acceptedMimeTypes.join(", "),
});

watch(files, async (f) => {
  if (!f || upload.status.value === "uploading") {
    reset();
    return;
  }
  const fileArray: File[] = [];
  for (let i = 0; i < f.length; i++) {
    const item = f.item(i);
    item && fileArray.push(item);
  }
  await upload.uploadFiles(fileArray);
  reset();
});

const upload = useUpload();
</script>

<template>
  <CommandBarButton
    v-if="upload.available"
    @click.stop="open"
    :disabled="!enabled || upload.status.value === 'uploading'"
    title="Add images"
  >
    <Spinner
      v-if="upload.status.value === 'uploading'"
      class="md:h-4 md:w-4 h-5 w-5"
    ></Spinner>
    <svg
      v-else
      class="md:w-4 md:h-4 w-5 h-5"
      focusable="false"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path
        d="M18 20H4V6h9V4H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-9h-2v9zm-7.79-3.17-1.96-2.36L5.5 18h11l-3.54-4.71zM20 4V1h-2v3h-3c.01.01 0 2 0 2h3v2.99c.01.01 2 0 2 0V6h3V4h-3z"
      ></path>
    </svg>
  </CommandBarButton>
</template>

<style scoped></style>
