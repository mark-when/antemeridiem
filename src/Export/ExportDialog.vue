<script setup lang="ts">
import Dialog from "@/Dialog/Dialog.vue";
import { usePage } from "@/Pages/composables/usePage";
import SaveAsDialog from "@/MenuBar/SaveAsDialog.vue";
import { computed, ref, toRaw, watch } from "vue";
import { FileHandleStorage, inferFileType } from "@/Storage/Storager";
import { PendingPage } from "@/Pages/src/Page";
import { usePageStore } from "@/Pages/pageStore";
import { useSettingsStore } from "@/Settings/settingsStore";
import { fileSave } from "browser-fs-access";
import { productUi } from "@/ProductPackages/productComposition";
import { parse } from "@markwhen/parser";
import {
  defaultSourceName,
  exportIcal,
  exportJson,
  renderSelfContainedHtml,
  type BundledViewId,
} from "@/core";

const { codeMirror, page, markwhen, transform, colorMap, exportDialogShowing } =
  usePage();
const pageStore = usePageStore();
const settingsStore = useSettingsStore();

const isMarkwhen = computed(() => page.storage.fileType === "markwhen");
const showingSaveToBrowser = ref(false);
const exportingKey = ref<string | null>(null);
const exportError = ref<string | null>(null);

const htmlViews: { id: BundledViewId; label: string }[] = [
  { id: "timeline", label: "Timeline" },
  { id: "calendar", label: "Calendar" },
  { id: "resume", label: "Resume" },
];

watch(exportDialogShowing, (showing) => {
  if (showing) {
    exportError.value = null;
  }
});

const isAbortError = (err: unknown) =>
  err instanceof DOMException && err.name === "AbortError";

const getStorageName = (): string | undefined => {
  const s = page.storage;
  if (s.providerMetadata?.name) {
    return s.providerMetadata.name;
  }
  if ("name" in s && typeof s.name === "string" && s.name) {
    return s.name;
  }
  if (
    "fileHandle" in s &&
    s.fileHandle &&
    typeof s.fileHandle === "object" &&
    "name" in s.fileHandle &&
    typeof s.fileHandle.name === "string"
  ) {
    return s.fileHandle.name;
  }
  return undefined;
};

const getExportBaseName = () => {
  const headerTitle =
    typeof markwhen.markwhen.value.header?.title === "string"
      ? markwhen.markwhen.value.header.title.trim()
      : "";
  const raw =
    headerTitle ||
    getStorageName()?.replace(/\.[^.]+$/, "") ||
    "Timeline";
  return raw.replace(/[<>:"/\\|?*]/g, "-").trim() || "Timeline";
};

const resolveBundledViewHtmlUrl = (viewId: BundledViewId): string => {
  const base = new URL(import.meta.env.BASE_URL, window.location.href);
  return new URL(`_bundled-views/${viewId}/index.html`, base).toString();
};

const copyToClipboard = () => {
  exportError.value = null;
  navigator.clipboard
    .writeText(codeMirror.currentText())
    .then(() => {
      alert("Copied to clipboard");
      exportDialogShowing.value = false;
    })
    .catch(console.error);
};

const saveToFile = async () => {
  exportError.value = null;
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
  try {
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
  } catch (err) {
    if (!isAbortError(err)) {
      exportError.value =
        err instanceof Error ? err.message : "Failed to save file.";
    }
  }
};

const exportAsHtml = async (viewId: BundledViewId) => {
  exportError.value = null;
  exportingKey.value = `html:${viewId}`;
  try {
    const templateUrl = resolveBundledViewHtmlUrl(viewId);
    const resp = await fetch(templateUrl);
    if (!resp.ok) {
      throw new Error(
        `Could not load bundled ${viewId} view template (HTTP ${resp.status}).`,
      );
    }
    const templateHtml = await resp.text();
    const rawText = codeMirror.currentText();
    const parsed = parse(rawText);
    const baseName = getExportBaseName();
    const html = renderSelfContainedHtml(
      templateHtml,
      {
        markwhenState: {
          rawText,
          parsed,
          transformed: toRaw(transform.transformedEvents.value),
        },
        appState: {
          isDark: settingsStore.inferredDarkMode,
          colorMap: toRaw(colorMap.value),
        },
      },
      {
        title:
          (typeof parsed.header?.title === "string" && parsed.header.title) ||
          baseName,
      },
    );
    await fileSave(new Blob([html], { type: "text/html;charset=utf-8" }), {
      fileName: `${baseName}-${viewId}.html`,
      extensions: [".html"],
    });
    exportDialogShowing.value = false;
  } catch (err) {
    if (!isAbortError(err)) {
      exportError.value =
        err instanceof Error
          ? err.message
          : `Failed to export ${viewId} HTML.`;
    }
  } finally {
    exportingKey.value = null;
  }
};

const exportAsJson = async () => {
  exportError.value = null;
  exportingKey.value = "json";
  try {
    const rawText = codeMirror.currentText();
    const activeTags = transform.filter[defaultSourceName] ?? [];
    const hasActiveTransform =
      activeTags.length > 0 ||
      transform.filterUntagged.value ||
      transform.sort.value !== "none";
    const json = exportJson(rawText, {
      pretty: true,
      sort: transform.sort.value,
      tags: activeTags.length ? [...activeTags] : undefined,
      includeUntagged: transform.filterUntagged.value,
      transformed: hasActiveTransform,
      isDark: settingsStore.inferredDarkMode,
    });
    const baseName = getExportBaseName();
    await fileSave(
      new Blob([json], { type: "application/json;charset=utf-8" }),
      {
        fileName: `${baseName}.json`,
        extensions: [".json"],
      },
    );
    exportDialogShowing.value = false;
  } catch (err) {
    if (!isAbortError(err)) {
      exportError.value =
        err instanceof Error ? err.message : "Failed to export JSON.";
    }
  } finally {
    exportingKey.value = null;
  }
};

const exportAsIcal = async () => {
  exportError.value = null;
  exportingKey.value = "ical";
  try {
    const rawText = codeMirror.currentText();
    const baseName = getExportBaseName();
    const ical = exportIcal(rawText, { name: baseName });
    await fileSave(
      new Blob([ical], { type: "text/calendar;charset=utf-8" }),
      {
        fileName: `${baseName}.ics`,
        extensions: [".ics"],
      },
    );
    exportDialogShowing.value = false;
  } catch (err) {
    if (!isAbortError(err)) {
      exportError.value =
        err instanceof Error ? err.message : "Failed to export iCal.";
    }
  } finally {
    exportingKey.value = null;
  }
};
</script>

<template>
  <Dialog
    v-model="exportDialogShowing"
    :is-mobile-sheet="true"
    class="md:max-w-72"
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
          class="flex flex-row items-center gap-2 rounded-sm px-2 dark:bg-zinc-950 dark:hover:bg-zinc-800 dark:text-white font-medium hover:bg-zinc-100 bg-white disabled:text-zinc-400 dark:disabled:text-zinc-500 py-2"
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
          class="flex flex-row items-center gap-2 rounded-sm px-2 dark:bg-zinc-950 dark:hover:bg-zinc-800 dark:text-white font-medium hover:bg-zinc-100 bg-white disabled:text-zinc-400 dark:disabled:text-zinc-500 py-2"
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

        <template v-if="isMarkwhen">
          <div
            class="mt-2 pt-2 border-t border-zinc-200 dark:border-zinc-800 flex flex-col"
          >
            <div
              class="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400"
            >
              Export as HTML
            </div>
            <button
              v-for="view in htmlViews"
              :key="view.id"
              :disabled="exportingKey !== null"
              class="flex flex-row items-center gap-2 rounded-sm px-2 dark:bg-zinc-950 dark:hover:bg-zinc-800 dark:text-white font-medium hover:bg-zinc-100 bg-white disabled:text-zinc-400 dark:disabled:text-zinc-500 py-2"
              @click="exportAsHtml(view.id)"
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
                  d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
                />
              </svg>
              <span>{{
                exportingKey === `html:${view.id}`
                  ? `Exporting ${view.label}...`
                  : `${view.label} (.html)`
              }}</span>
            </button>
          </div>

          <div
            class="mt-2 pt-2 border-t border-zinc-200 dark:border-zinc-800 flex flex-col"
          >
            <button
              :disabled="exportingKey !== null"
              class="flex flex-row items-center gap-2 rounded-sm px-2 dark:bg-zinc-950 dark:hover:bg-zinc-800 dark:text-white font-medium hover:bg-zinc-100 bg-white disabled:text-zinc-400 dark:disabled:text-zinc-500 py-2"
              @click="exportAsJson"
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
                  d="M7 8h10M7 12h6m-6 4h10M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z"
                />
              </svg>
              <span>Export as JSON (.json)</span>
            </button>
            <button
              :disabled="exportingKey !== null"
              class="flex flex-row items-center gap-2 rounded-sm px-2 dark:bg-zinc-950 dark:hover:bg-zinc-800 dark:text-white font-medium hover:bg-zinc-100 bg-white disabled:text-zinc-400 dark:disabled:text-zinc-500 py-2"
              @click="exportAsIcal"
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
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              <span>Export as iCal (.ics)</span>
            </button>
          </div>
        </template>

        <p
          v-if="exportError"
          role="alert"
          class="mt-2 px-2 py-1.5 text-xs rounded-sm bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300"
        >
          {{ exportError }}
        </p>
      </div>
      <SaveAsDialog v-model="showingSaveToBrowser" /></div
  ></Dialog>
</template>

<style scoped></style>
