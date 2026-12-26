<script setup lang="ts">
import { ref } from "vue";
import { fileOpen } from "browser-fs-access";
import { useOpenFile } from "@/Sidebar/composables/useOpenFile";
import { usePageStore } from "@/Pages/pageStore";
import { PendingPage } from "@/Pages/src/Page";
import { DraftStorage } from "@/Storage/Storager";
import { useStorageStore } from "@/Storage/storageStore";
import { importIcal } from "@/core";

const { openFile } = useOpenFile();
const pageStore = usePageStore();
const storageStore = useStorageStore();

const importError = ref<string | null>(null);

const isAbortError = (err: unknown) =>
  err instanceof DOMException && err.name === "AbortError";

const importIcalFile = async () => {
  importError.value = null;
  try {
    const blob = await fileOpen({
      description: "iCalendar File",
      extensions: [".ics", ".ical", ".icalendar", ".ifb"],
      mimeTypes: ["text/calendar"],
    });
    const icsText = await blob.text();
    const markwhenText = importIcal(icsText);
    const rawName = blob.name || "Imported.ics";
    const pageName = /\.(?:ics|ical|icalendar|ifb)$/i.test(rawName)
      ? rawName.replace(/\.(?:ics|ical|icalendar|ifb)$/i, ".mw")
      : `${rawName}.mw`;
    const storage = new DraftStorage({
      name: pageName,
      startingText: markwhenText,
      lastUsedKey: undefined,
      fileType: "markwhen",
    });
    const pending = new PendingPage(pageName, {
      type: "draft",
      fileType: "markwhen",
      loader: () => ({ ok: storage }),
    });
    storageStore.showingOpenDialog = false;
    pageStore.addPage(pending);
  } catch (err) {
    if (!isAbortError(err)) {
      importError.value =
        err instanceof Error
          ? `Could not import iCal file: ${err.message}`
          : "Could not import iCal file.";
    }
  }
};
</script>

<template>
  <div class="flex flex-col pl-3 gap-2">
    <div class="flex flex-row flex-wrap gap-2">
      <button
        @click="openFile"
        class="border-2 dark:border-zinc-700 flex flex-row items-center md:px-2 md:py-0 px-1 rounded-sm bg-zinc-50 hover:bg-zinc-100 transition dark:bg-zinc-800 tagButton font-bold text-sm lg:text-base dark:hover:bg-zinc-900"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          class="w-4 h-4 mr-2"
        >
          <path
            d="M4.75 3A1.75 1.75 0 003 4.75v2.752l.104-.002h13.792c.035 0 .07 0 .104.002V6.75A1.75 1.75 0 0015.25 5h-3.836a.25.25 0 01-.177-.073L9.823 3.513A1.75 1.75 0 008.586 3H4.75zM3.104 9a1.75 1.75 0 00-1.673 2.265l1.385 4.5A1.75 1.75 0 004.488 17h11.023a1.75 1.75 0 001.673-1.235l1.384-4.5A1.75 1.75 0 0016.896 9H3.104z"
          />
        </svg>
        Open
      </button>
      <button
        @click="importIcalFile"
        class="border-2 dark:border-zinc-700 flex flex-row items-center md:px-2 md:py-0 px-1 rounded-sm bg-zinc-50 hover:bg-zinc-100 transition dark:bg-zinc-800 tagButton font-bold text-sm lg:text-base dark:hover:bg-zinc-900"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          class="w-4 h-4 mr-2"
        >
          <path
            fill-rule="evenodd"
            d="M5.75 2a.75.75 0 01.75.75V4h7V2.75a.75.75 0 011.5 0V4h.25A2.75 2.75 0 0118 6.75v8.5A2.75 2.75 0 0115.25 18H4.75A2.75 2.75 0 012 15.25v-8.5A2.75 2.75 0 014.75 4H5V2.75A.75.75 0 015.75 2zm-1 5.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25v-6.5c0-.69-.56-1.25-1.25-1.25H4.75z"
            clip-rule="evenodd"
          />
        </svg>
        Import iCal (.ics)
      </button>
    </div>
    <p
      v-if="importError"
      role="alert"
      class="text-xs text-red-600 dark:text-red-400"
    >
      {{ importError }}
    </p>
  </div>
</template>

<style scoped></style>
