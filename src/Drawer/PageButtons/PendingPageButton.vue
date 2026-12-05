<script setup lang="ts">
import { computed } from "vue";
import PageButtonInner from "./PageButtonInner.vue";
import FileIcon from "@/Menu/Account/Tree/FileIcon.vue";
import { PendingPage } from "@/Pages/src/Page";

const props = defineProps<{
  page: PendingPage;
  translate?: number;
  paneId: number;
  isActive: boolean;
  id: number;
  hasError: boolean;
}>();

const emit = defineEmits<{
  (event: "doneMoving"): void;
  (event: "moving", translateX: number): void;
  (event: "close"): void;
  (event: "click"): void;
}>();

const title = computed(() => {
  const page = props.page;
  return page.storage?.type === "collab"
    ? page.name.split("/").filter(Boolean)[
        page.name.split("/").filter(Boolean).length - 1
      ]
    : page.name;
});
</script>

<template>
  <UTooltip :text="title" arrow class="z-20">
    <PageButtonInner
      v-bind="$attrs"
      :translate="translate"
      :id="id"
      :pane-id="paneId"
      :is-active="isActive"
      :hasError="hasError"
      @done-moving="emit('doneMoving')"
      @moving="emit('moving', $event)"
      @close="emit('close')"
      @click="emit('click')"
    >
      <template #icon>
        <FileIcon
          v-if="page.storage"
          :file-type="
            page.storage.fileType === 'markdown'
              ? '.md'
              : page.storage.fileType === 'markwhen'
                ? '.mw'
                : undefined
          "
        ></FileIcon>
      </template>
      <span>{{ title }}</span>
    </PageButtonInner>
  </UTooltip>
</template>

<style scoped></style>
