<script setup lang="ts">
import { useStorageStore } from "@/Storage/storageStore";
import { computed, nextTick, ref, watch } from "vue";
import Dialog from "@/Dialog/Dialog.vue";
import { PendingPage } from "@/Pages/src/Page";
import { usePageStore } from "@/Pages/pageStore";
import { DraftStorage } from "./Storager";
import { useDraftsStore } from "./draftsStore";
import { useStartingText } from "./startingText";
import DialogPrimaryButton from "@/Dialog/DialogPrimaryButton.vue";
import DialogSecondaryButton from "@/Dialog/DialogSecondaryButton.vue";
import { randomName } from "@/Pages/randomName";

const storageStore = useStorageStore();
const pageStore = usePageStore();
const draftsStore = useDraftsStore();
const input = ref();
const startingText = useStartingText();

const newOffline = async (name: string) => {
  const draftStorage = new DraftStorage({
    name,
    startingText: startingText.get(),
    lastUsedKey: undefined,
  });
  draftStorage.save(startingText.get());
  const newPending = new PendingPage(name, {
    type: "draft",
    loader: () => ({
      ok: draftStorage,
    }),
  });
  if (
    pageStore.activePage instanceof PendingPage &&
    !pageStore.activePage.storage
  ) {
    pageStore.replaceActivePage(newPending);
  } else {
    pageStore.addPage(newPending);
  }
  storageStore.showingOpenDialog = false;
  draftsStore.refreshDrafts();
};

const name = ref<string>("");

const save = () => {
  newOffline(computedName.value);
  draftsStore.showingDialog = false;
};

watch(
  () => draftsStore.showingDialog,
  (showing) => {
    if (showing) {
      reset();
      nextTick(() => {
        input.value?.focus();
      });
    }
  },
);

const reset = () => {
  name.value = "";
};

const computedName = computed(() => {
  if (name.value) {
    return name.value;
  }
  return randomName();
});

const close = () => {
  draftsStore.showingDialog = false;
};
</script>

<template>
  <Dialog v-model="draftsStore.showingDialog">
    <template #header>
      <div
        class="p-2 pl-4 flex flex-row items-center dark:text-white text-zinc-800 text-sm font-bold"
      >
        New
      </div></template
    >
    <form class="w-full flex px-2 pb-2 flex-col" @submit.prevent="save">
      <input
        ref="input"
        type="text"
        :placeholder="computedName"
        v-model="name"
        class="w-full py-1 px-2 outline-hidden rounded-sm dark:bg-zinc-700 font-bold dark:text-white bg-white"
      />
      <div class="flex flex-row mt-2 gap-1 justify-end">
        <DialogSecondaryButton @click.prevent="close">
          Cancel</DialogSecondaryButton
        ><DialogPrimaryButton> Create </DialogPrimaryButton>
      </div>
    </form>
  </Dialog>
</template>

<style scoped></style>
