<script setup lang="ts">
import Dialog from "@/Dialog/Dialog.vue";
import { usePage } from "@/Pages/composables/usePage";
import SaveAsDialog from "@/MenuBar/SaveAsDialog.vue";
import { ref } from "vue";
import { FileHandleStorage, inferFileType } from "@/Storage/Storager";
import { PendingPage } from "@/Pages/src/Page";
import { usePageStore } from "@/Pages/pageStore";
import { fileSave } from "browser-fs-access";
import { productUi } from "@/ProductPackages/productComposition";

const { codeMirror, page, markwhen } = usePage();
const pageStore = usePageStore();
const { exportDialogShowing } = usePage();

const copyToClipboard = () => {
  navigator.clipboard
    .writeText(codeMirror.currentText())
    .then(() => {
      alert("Copied to clipboard");
      exportDialogShowing.value = false;
    })
    .catch(console.error);
};

const showingSaveToBrowser = ref(false);

const saveToFile = async () => {
  const s = codeMirror.currentText();
  const ft = page.storage.fileType;
  const mime =
    ft === "markdown"
      ? "text/markdown"
      : ft === "markwhen"
        ? "text/markwhen"
        : "text/plain";
  const extension =
    ft === "markdown" ? ".md" : ft === "plaintext" ? ".txt" : ".mw";
  const baseName = markwhen.markwhen.value.header.title || "Note";
  const fileName = baseName.endsWith(extension)
    ? baseName
    : `${baseName}${extension}`;
  const handle = await fileSave(
    new Blob([s], {
      type: mime,
    }),
    {
      fileName,
    },
  );
  exportDialogShowing.value = false;
  if (handle && confirm(`Open ${handle.name}?`)) {
    const fileType = inferFileType(
      handle.name,
      undefined,
      page.storage.fileType,
    );
    const storage = new FileHandleStorage(handle, s, fileType);
    const pending = new PendingPage(handle.name, {
      type: "fileHandle",
      fileType,
      loader: () => ({ ok: storage }),
    });
    pageStore.addPage(pending);
  }
};
</script>

<template>
  <Dialog
    v-model="exportDialogShowing"
    :is-mobile-sheet="true"
    class="md:max-w-64"
    ><template #header>
      <div
        class="ml-2 p-2 flex flex-row items-center dark:text-white text-zinc-800 text-sm font-bold w-full"
      >
        {{ productUi.exportOptions ? "Share & Export" : "Export" }}
      </div></template
    >
    <div
      class="gap-1 flex flex-col pb-2 pt-2 lg:pt-0 text-sm"
      style="overflow: auto"
    >
      <component :is="productUi.exportOptions" v-if="productUi.exportOptions" />
      <!-- <ExportToImage /> -->
      <div class="flex flex-col px-2">
        <button
          class="flex flex-row items-center gap-2 rounded-sm px-2 dark:bg-zinc-950 dark:hover:bg-zinc-800 dark:text-white font-medium hover:bg-zinc-100 bg-white disabled:text-zinc-400 dark:disabled:text-zinc-500 px-2 py-2"
          @click="copyToClipboard"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
            /></svg
          >Copy text to clipboard
        </button>
        <button
          class="flex flex-row items-center gap-2 rounded-sm px-2 dark:bg-zinc-950 dark:hover:bg-zinc-800 dark:text-white font-medium hover:bg-zinc-100 bg-white disabled:text-zinc-400 dark:disabled:text-zinc-500 px-2 py-2"
          @click="saveToFile"
        >
          <svg
            class="h-4 w-4"
            focusable="false"
            aria-hidden="true"
            fill="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zM6 20V4h7v5h5v11H6z"
            ></path></svg
          >Save to file
        </button>
        <!-- <button
          class="flex flex-row items-center gap-2 rounded-sm px-2 dark:bg-zinc-950 dark:hover:bg-zinc-800 dark:text-white font-medium hover:bg-zinc-100 bg-white disabled:text-zinc-400 dark:disabled:text-zinc-500 px-2 py-2"
          @click="saveToBrowser"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4"
            width="40"
            height="40"
            viewBox="0 0 24 24"
            stroke-width="2"
            stroke="currentColor"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
            <path d="M 14 3 V 7 A 1 1 0 0 0 15 8 H 19"></path>
            <line x1="11" x2="21" y1="13" y2="23"></line>
            <path
              d="M 8 21 H 7 A 2 2 0 0 1 5 19 V 5 A 2 2 0 0 1 7 3 H 14 L 19 8 V 10 M 17.91 20.89 H 13.455 C 11.8832 20.89 10.6084 19.6709 10.6084 18.1675 S 11.8832 15.445 13.455 15.445 M 15.0655 13.4146 C 15.2645 13.3094 15.4769 13.2216 15.7008 13.1545 C 16.8503 12.806 18.1189 13.0371 19.0283 13.7595 C 19.9375 14.4806 20.3501 15.5847 20.11 16.655 H 20.715 A 2.1175 2.1175 90 0 1 22.0533 20.4133"
            ></path></svg
          >Save to browser...
        </button> -->
      </div>
      <SaveAsDialog v-model="showingSaveToBrowser" /></div
  ></Dialog>
</template>

<style scoped></style>
