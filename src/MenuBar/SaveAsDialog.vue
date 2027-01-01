<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import Dialog from "@/Dialog/Dialog.vue";
import { usePage } from "@/Pages/composables/usePage";
import { DraftStorage } from "@/Storage/Storager";
import { usePageStore } from "@/Pages/pageStore";
import { useDraftsStore } from "@/Storage/draftsStore";
import { PendingPage } from "@/Pages/src/Page";
import DialogSecondaryButton from "@/Dialog/DialogSecondaryButton.vue";
import DialogPrimaryButton from "@/Dialog/DialogPrimaryButton.vue";

const pageStore = usePageStore();
const draftsStore = useDraftsStore();
const input = ref();

const props = defineProps<{ modelValue: boolean }>();
const emits = defineEmits<{
  (event: "update:modelValue", open: boolean): void;
}>();

const { codeMirror, page, exportDialogShowing, markwhen } = usePage();
const firstPageTitle = computed(() => markwhen.header.value.title);

const fileNamePlaceholder = computed(() => {
  if (page.storage.type === "draft") {
    const name = (page.storage as DraftStorage).name;
    if (name) {
      return name;
    }
  }
  if (page.storage.providerMetadata) {
    const name = page.storage.providerMetadata.path
      .split("/")
      .filter((s) => !!s)
      .slice(-1)[0];
    if (name) {
      return name;
    }
  }
  if (firstPageTitle.value) {
    return firstPageTitle.value;
  }
  return "Timeline";
});

const name = ref<string>(fileNamePlaceholder.value);

const save = () => {
  const text = codeMirror.currentText();
  const n = name.value;
  const pending = new PendingPage(n, {
    type: "draft",
    loader: () => {
      const ds = new DraftStorage({
        name: n,
        startingText: text,
        lastUsedKey: undefined,
      });
      ds.save(text);
      draftsStore.refreshDrafts();
      return {
        ok: ds,
      };
    },
  });
  pageStore.replaceActivePage(pending);
  dialogShowing.value = false;
  exportDialogShowing.value = false;
};

const dialogShowing = computed({
  get() {
    return props.modelValue;
  },
  set(value) {
    emits("update:modelValue", value);
  },
});

watch(dialogShowing, (showing) => {
  if (showing) {
    reset();
    nextTick(() => {
      input.value?.focus();
    });
  }
});

const reset = () => {
  name.value = fileNamePlaceholder.value;
};
</script>

<template>
  <Dialog v-model="dialogShowing">
    <template #header>
      <div
        class="px-mw-dialog-double py-mw-dialog flex flex-row items-center text-mw-text font-bold text-sm"
      >
        Save as
      </div></template
    >
    <form class="w-full flex px-mw-dialog pb-mw-dialog flex-col" @submit.prevent="save">
      <input
        ref="input"
        type="text"
        placeholder="Name"
        v-model="name"
        class="w-full py-1 px-2 outline-hidden rounded-sm bg-mw-elevated border border-mw-border font-bold text-mw-text"
        required
      />
      <div class="flex flex-row mt-2 gap-1 justify-end">
        <DialogSecondaryButton @click.prevent="dialogShowing = false"
          >Cancel</DialogSecondaryButton
        >
        <DialogPrimaryButton :disabled="!name"> Save </DialogPrimaryButton>
      </div>
    </form>
  </Dialog>
</template>

<style scoped></style>
