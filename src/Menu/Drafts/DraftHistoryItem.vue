<script setup lang="ts">
import type { Draft } from "@/Storage/getDrafts";
import { DateTime } from "luxon";
import { ref, watch } from "vue";
import { PendingPage } from "@/Pages/src/Page";
import { usePageStore } from "@/Pages/pageStore";
import { DraftStorage } from "@/Storage/Storager";
import { useDraftsStore } from "@/Storage/draftsStore";
import { useStorageStore } from "@/Storage/storageStore";

const props = defineProps<{ draft: Draft }>();
const emit = defineEmits<{ (event: "refresh" | "close"): void }>();
// const { codeMirror } = usePage()
// const storageStore = useStorageStore();
const pageStore = usePageStore();
const draftsStore = useDraftsStore();
const storageStore = useStorageStore();

const restore = () => {
  pageStore.addPage(
    new PendingPage(props.draft.name || "Draft", {
      type: "draft",
      loader: () => ({
        ok: new DraftStorage({
          name: props.draft.name,
          lastUsedKey: props.draft.key,
          startingText: props.draft.rawString,
        }),
      }),
    })
  );

  emit("close");
  storageStore.showingOpenDialog = false;
};

const del = () => {
  localStorage.removeItem(props.draft.key);
  emit("refresh");
};

const copied = ref("idle");
const copy = async () => {
  if (!navigator.clipboard) {
    return alert("Clipboard not available :/");
  }
  try {
    await navigator.clipboard.writeText(props.draft.rawString);
    copied.value = "copied";
  } catch (e) {
    alert("Unable to copy to clipboard: " + e);
  }
};

watch(copied, (val, oldVal) => {
  if (oldVal === "idle" && val === "copied") {
    setTimeout(() => (copied.value = "idle"), 5000);
  }
});
</script>

<template>
  <div class="flex flex-col">
    <div class="flex flex-row pb-2">
      <div
        class="flex flex-col w-full group border-l border-transparent px-2 hover:border-zinc-500 dark:hover:border-zinc-400"
      >
        <button
          class="lg:hover:underline lg:hover:bg-zinc-100 lg:dark:hover:bg-zinc-900 flex flex-row text-zinc-800 dark:text-zinc-200 lg:hover:text-black lg:dark:hover:text-zinc-100"
          @click="restore"
        >
          <!-- <div class="text-sm">{{ summary }}</div> -->
          <div
            class="text-sm leading-4 text-left flex flex-row items-center"
            v-if="draft.dateTime"
          >
            {{ draft.dateTime.toLocaleString(DateTime.TIME_WITH_SECONDS) }}
          </div>
          <div
            title="Number of letters"
            class="ml-auto text-xs flex flex-row items-center dark:text-zinc-400 text-zinc-500"
          >
            {{ props.draft.rawString.length }} chars
          </div>
        </button>
        <div class="flex">
          <button
            class="hover:underline text-xs ml-auto mr-2 text-transparent dark:group-hover:text-zinc-400 group-hover:text-zinc-500"
            @click="copy"
          >
            {{ copied === "idle" ? "Copy" : "Copied to clipboard" }}
          </button>
          <button
            class="hover:underline text-xs text-transparent dark:group-hover:text-red-400 group-hover:text-red-500"
            @click="del"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped></style>
