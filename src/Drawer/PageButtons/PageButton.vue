<script setup lang="ts">
import type { Page } from "@/Pages/src/Page";
import PageButtonInner from "./PageButtonInner.vue";
import type {
  DraftStorage,
  FileHandleStorage,
  NativeFileStorage,
} from "@/Storage/Storager";
import { computed, ref, watch, unref, onMounted } from "vue";
import CollabIndicator from "./CollabIndicator.vue";
import { usePageStore } from "@/Pages/pageStore";
import ErrorDialog from "@/AppDialogs/ErrorDialog.vue";
import FileIcon from "@/Menu/Account/Tree/FileIcon.vue";

const props = defineProps<{
  translate?: number;
  page: Page;
  paneId?: number;
  isActive: boolean;
}>();

const emit = defineEmits<{
  (event: "doneMoving"): void;
  (event: "moving", translateX: number): void;
  (event: "close"): void;
}>();

const title = computed(() => {
  const { storage } = props.page;
  if (storage.type === "draft") {
    const s = storage as DraftStorage;
    return (
      "* " + (s.name ? (s.name === "__draft" ? "Draft" : s.name) : "Draft")
    );
  }
  if (storage.type === "fileHandle") {
    const s = storage as FileHandleStorage;
    return s.fileHandle.name;
  }
  if (storage.type === "nativeFile") {
    const s = storage as NativeFileStorage;
    return s.name;
  }
  if (storage.type === "collab") {
    const parts = (storage.providerMetadata?.path ?? "")
      .split("/")
      .filter(Boolean);
    const t = parts[parts.length - 1];
    return t + (t.includes(".") ? "" : ".mw");
  }
});

const pageStore = usePageStore();
const pageState = computed(() => pageStore.pageStates[props.page.id]);
const error = ref();
const showingErrorDialog = ref(false);

watch(
  () => pageState.value?.collab.error,
  (collabError) => {
    if (collabError) {
      error.value = collabError as unknown as {
        title: string;
        message: string;
      };
    }
  },
);

const showError = () => {
  const explanation = error.value?.title ? error.value : undefined;
  error.value = {
    title:
      explanation?.title || `Your changes to ${title.value} aren't being saved`,
    message:
      explanation?.message ||
      `You do not have edit access to this document.
You may need to log in, or ask the owner to add you as an editor.

You may edit your own copy by exporting it.`,
  };
  showingErrorDialog.value = true;
};

const clearError = () => {
  error.value = undefined;
};

const isWebkit = ref(false);
onMounted(() => {
  isWebkit.value = navigator.userAgent.indexOf("AppleWebKit") !== -1;
});
</script>

<template>
  <UTooltip :text="title" arrow>
    <PageButtonInner
      v-bind="$attrs"
      :translate="translate"
      :id="page.id"
      :pane-id="paneId"
      :is-active="isActive"
      @done-moving="emit('doneMoving')"
      @moving="emit('moving', $event)"
      @close="emit('close')"
      :hasError="!!error"
    >
      <template #icon>
        <FileIcon
          :file-type="
            page.storage.fileType === 'markdown'
              ? '.md'
              : page.storage.fileType === 'markwhen'
                ? '.mw'
                : undefined
          "
        ></FileIcon>
      </template>
      <button
        aria-label="Changes are not being saved"
        class="rounded-full bg-orange-200 text-orange-800 border-orange-700 border-2"
        v-if="error"
        @click.stop="showError"
      >
        <svg
          class="h-3 w-3 p-px"
          focusable="false"
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <circle cx="12" cy="19" r="2"></circle>
          <path d="M10 3h4v12h-4z"></path>
        </svg>
      </button>
      <CollabIndicator
        v-if="page.storage.type === 'collab'"
        :pageId="page.id"
      ></CollabIndicator>
      <span>{{ title }}</span>
    </PageButtonInner>
  </UTooltip>
  <ErrorDialog
    v-model="showingErrorDialog"
    :error="error"
    @clearError="clearError"
  ></ErrorDialog>
</template>

<style scoped></style>
