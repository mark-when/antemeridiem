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
        class="flex flex-col w-full group border-l border-transparent px-2 hover:border-mw-border-strong"
      >
        <button
          class="lg:hover:underline lg:hover:bg-mw-hover flex flex-row text-mw-text lg:hover:text-mw-text"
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
            class="ml-auto text-xs flex flex-row items-center text-mw-text-muted"
          >
            {{ props.draft.rawString.length }} chars
          </div>
        </button>
        <div class="flex">
          <button
            class="hover:underline text-xs ml-auto mr-2 text-transparent group-hover:text-mw-text-muted"
            @click="copy"
          >
            {{ copied === "idle" ? "Copy" : "Copied to clipboard" }}
          </button>
          <button
            class="hover:underline text-xs text-transparent group-hover:text-mw-error"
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
