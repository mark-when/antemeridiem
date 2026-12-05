<script setup lang="ts">
import { useWindowChrome } from "@/App/composables/useWindowChrome";
import { computed, ref, watch } from "vue";
import {
  searchFiles,
  suggestFiles,
  type FileSearchResult,
} from "@/Search/useFileSearch";
import { openFileByKey } from "@/Search/openFile";
import Spinner from "@/utilities/Spinner.vue";

const searchInput = ref<HTMLInputElement>();
const query = ref("");
const results = ref<FileSearchResult[]>([]);
const loading = ref(false);
const hasQuery = computed(() => query.value.trim().length > 0);
const showOptions = ref(false);
const onlySearchMwMd = ref(true);
const filteredResults = computed(() => {
  if (onlySearchMwMd.value) {
    return results.value.filter((result) =>
      result.name.toLowerCase().match(/\.(mw|md)$/),
    );
  }
  return results.value;
});
const groupedResults = computed(() => {
  const groups = new Map<string, FileSearchResult[]>();
  for (const result of filteredResults.value) {
    const rootName = result.displayName.split("/")[0] || "Files";
    if (!groups.has(rootName)) {
      groups.set(rootName, []);
    }
    groups.get(rootName)!.push(result);
  }
  return Array.from(groups.entries()).map(([rootName, items]) => ({
    rootName,
    items,
  }));
});
const focusInput = () => {
  searchInput.value?.focus();
  searchInput.value?.select();
};

defineExpose({ focusInput });

let searchToken = 0;

if (typeof localStorage !== "undefined") {
  const stored = localStorage.getItem("only_search_mw_md");
  if (stored !== null) {
    onlySearchMwMd.value = stored === "true";
  }
}

const runSearch = async (rawQuery: string) => {
  const currentToken = ++searchToken;
  const trimmed = rawQuery.trim();

  if (!trimmed) {
    results.value = [];
    loading.value = false;
    return;
  }

  const fast = suggestFiles(trimmed, { limit: 50 });
  const fastFiltered = onlySearchMwMd.value
    ? fast.filter((r) => r.name.toLowerCase().match(/\.(mw|md)$/))
    : fast;
  results.value = fastFiltered.map((r) => ({ ...r, score: 0 }));

  try {
    loading.value = true;
    const next = await searchFiles(trimmed, {
      searchContent: true,
      extensions: onlySearchMwMd.value ? ["mw", "md"] : undefined,
      onProgress: (progress) => {
        if (currentToken !== searchToken) return;
        results.value = progress;
      },
    });
    if (currentToken !== searchToken) return;
    results.value = next;
  } catch (e) {
    if (currentToken !== searchToken) return;
    console.warn("Search failed", e);
    results.value = [];
  } finally {
    if (currentToken === searchToken) {
      loading.value = false;
    }
  }
};

watch(onlySearchMwMd, (value) => {
  if (typeof localStorage !== "undefined") {
    localStorage.setItem("only_search_mw_md", value ? "true" : "false");
  }
  if (query.value.trim()) {
    void runSearch(query.value);
  }
});

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const highlightSnippet = (snippet: string, queryText: string) => {
  const trimmed = queryText.trim();
  const escaped = escapeHtml(snippet || "");
  if (!trimmed) return escaped;
  const terms = trimmed
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  let highlighted = escaped;
  for (const term of terms) {
    const re = new RegExp(`(${escapeRegExp(term)})`, "ig");
    highlighted = highlighted.replace(re, "<mark>$1</mark>");
  }
  return highlighted;
};

let debounceId: number | undefined;
watch(
  () => query.value,
  (val) => {
    if (debounceId) {
      window.clearTimeout(debounceId);
    }
    debounceId = window.setTimeout(async () => {
      await runSearch(val);
    }, 200);
  },
);

const openResult = async (result: FileSearchResult) => {
  await openFileByKey(result.key, result.displayName);
};
</script>

<template>
  <div class="flex flex-col gap-1 overflow-hidden h-full">
    <div class="mx-2 my-1 relative">
      <input
        ref="searchInput"
        type="text"
        placeholder="Search local files"
        class="w-full px-2 py-1 pr-16 dark:bg-zinc-800 bg-white rounded text-sm focus:outline-0 dark:border-zinc-700 border"
        v-model="query"
      />
      <div
        class="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2"
      >
        <Spinner v-if="loading" class="h-4 w-4" />
        <UTooltip text="Search options" arrow>
          <button
            type="button"
            class="rounded p-0.5 text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
            aria-label="Search options"
            @click.stop="showOptions = !showOptions"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-4 w-4"
            >
              <path d="M10 5H3" />
              <path d="M12 19H3" />
              <path d="M14 3v4" />
              <path d="M16 17v4" />
              <path d="M21 12h-9" />
              <path d="M21 19h-5" />
              <path d="M21 5h-7" />
              <path d="M8 10v4" />
              <path d="M8 12H3" />
            </svg>
          </button>
        </UTooltip>
      </div>
    </div>
    <div
      v-if="showOptions"
      class="mx-2 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-2 text-xs z-10"
      @click.stop
    >
      <label class="flex items-center justify-between gap-2">
        <span class="text-zinc-600 dark:text-zinc-300"
          >Markdown and markwhen only</span
        >
        <input type="checkbox" class="h-4 w-4" v-model="onlySearchMwMd" />
      </label>
      <div class="mt-1 text-[11px] text-zinc-400">
        Only search .mw and .md files
      </div>
    </div>
    <div
      v-if="!filteredResults.length && !loading && query"
      class="text-xs px-4"
    >
      Nothing found
    </div>
    <div
      v-if="filteredResults.length"
      class="mx-2 flex flex-col gap-2 overflow-auto"
    >
      <div v-for="group in groupedResults" :key="group.rootName">
        <div class="text-[11px] uppercase text-zinc-400 px-2">
          {{ group.rootName }}
        </div>
        <div class="flex flex-col gap-1">
          <button
            v-for="result in group.items"
            :key="result.key"
            class="text-left text-xs px-2 py-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800"
            @click="openResult(result)"
          >
            <div class="flex items-center justify-between">
              <span class="truncate">{{ result.displayName }}</span>
              <span
                v-if="result.matchCount"
                class="ml-2 text-[10px] text-zinc-400"
              >
                {{ result.matchCount }}
              </span>
            </div>
            <div
              v-if="result.snippet"
              class="text-[11px] text-zinc-400"
              style="overflow: hidden; text-overflow: ellipsis"
            >
              <span v-html="highlightSnippet(result.snippet, query)" />
            </div>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped></style>
