<script setup lang="ts">
import SettingsSelect from "./SettingsSelect.vue";
import {
  useSettingsStore,
  type ThemeCatalogEntry,
} from "./settingsStore.ts";
import { themeOptions } from "./settings.types.ts";
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import { isElectron } from "@/App/composables/isElectron";
import Switch from "@/utilities/Switch.vue";
import { computed, onMounted, ref } from "vue";
import SettingsSubsection from "./SettingsSubsection.vue";
import {
  hostedServicesEnabled,
  productName,
  productUi,
} from "@/ProductPackages/productComposition";
import {
  ACCENT_PRESETS,
  resolveThemeVariant,
  type ThemeSnippet,
  type ThemeVariantKey,
} from "@/Theme";

const settingsStore = useSettingsStore();
const ists = ref(false);
const desktopMode = computed(
  () =>
    isElectron() &&
    typeof window !== "undefined" &&
    Boolean(window.electronAPI?.openThemesFolder),
);

onMounted(() => {
  ists.value = useIsTouchscreen().isTouchscreen.value;
  if (desktopMode.value) {
    void settingsStore.refreshDesktopTheming();
  }
});

// Theme preview swatches helper
const getPreviewColors = (
  entry: ThemeCatalogEntry,
  variant: ThemeVariantKey,
) => {
  const resolved = resolveThemeVariant(entry.definition, variant);
  return {
    bg: resolved.tokens["bg-primary"],
    secondary: resolved.tokens["bg-secondary"],
    text: resolved.tokens["text-primary"],
    accent: resolved.tokens.accent,
    border: resolved.tokens["border-default"],
  };
};

const isSystemMode = computed(
  () => settingsStore.appearanceMode === "System",
);

const singleModeVariant = computed<ThemeVariantKey>(() =>
  settingsStore.appearanceMode === "Dark" ? "dark" : "light",
);

const singleModeThemes = computed(() =>
  singleModeVariant.value === "dark"
    ? settingsStore.availableDarkThemes
    : settingsStore.availableLightThemes,
);

const singleModeSelectedId = computed({
  get: () =>
    singleModeVariant.value === "dark"
      ? settingsStore.darkThemeId
      : settingsStore.lightThemeId,
  set: (id: string) => {
    settingsStore.selectThemeForCurrentMode(id);
  },
});

const lightThemeModel = computed({
  get: () => settingsStore.lightThemeId,
  set: (id: string) => {
    settingsStore.selectLightTheme(id);
  },
});

const darkThemeModel = computed({
  get: () => settingsStore.darkThemeId,
  set: (id: string) => {
    settingsStore.selectDarkTheme(id);
  },
});

// Accent color picker
const effectiveAccentHex = computed(
  () =>
    settingsStore.accentOverride ??
    settingsStore.resolvedTheme.tokens.accent ??
    "#467445",
);

const onAccentColorInput = (event: Event) => {
  const target = event.target as HTMLInputElement | null;
  if (target?.value) {
    settingsStore.setAccentOverride(target.value);
  }
};

// Custom theme import/export
const themeFileInput = ref<HTMLInputElement | null>(null);
const showPasteThemeForm = ref(false);
const pasteThemeJson = ref("");
const importFeedback = ref<{
  kind: "success" | "error";
  message: string;
  warnings?: string[];
} | null>(null);

const triggerThemeFileImport = () => {
  importFeedback.value = null;
  themeFileInput.value?.click();
};

const applyImportedThemeText = (text: string) => {
  const outcome = settingsStore.importCustomTheme(text);
  if (!outcome.ok) {
    importFeedback.value = {
      kind: "error",
      message: outcome.errors.join(" "),
      warnings: outcome.warnings,
    };
    return false;
  }
  const imported = outcome.value;
  if (imported.variants.light && imported.variants.dark) {
    settingsStore.lightThemeId = imported.id;
    settingsStore.darkThemeId = imported.id;
  } else if (imported.variants.dark) {
    settingsStore.darkThemeId = imported.id;
  } else if (imported.variants.light) {
    settingsStore.lightThemeId = imported.id;
  }
  importFeedback.value = {
    kind: "success",
    message: `Imported "${imported.name}".`,
    warnings: outcome.warnings,
  };
  return true;
};

const onThemeFileSelected = async (event: Event) => {
  const input = event.target as HTMLInputElement | null;
  const file = input?.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    applyImportedThemeText(text);
  } catch (err) {
    importFeedback.value = {
      kind: "error",
      message:
        err instanceof Error ? err.message : "Could not read theme file.",
    };
  } finally {
    if (input) {
      input.value = "";
    }
  }
};

const submitPastedThemeJson = () => {
  if (!pasteThemeJson.value.trim()) {
    importFeedback.value = {
      kind: "error",
      message: "Paste a valid theme.json object first.",
    };
    return;
  }
  if (applyImportedThemeText(pasteThemeJson.value)) {
    pasteThemeJson.value = "";
    showPasteThemeForm.value = false;
  }
};

const exportCurrentTheme = () => {
  const json = settingsStore.exportActiveThemeJson();
  const id = settingsStore.activeThemeEntry.definition.id || "theme";
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${id}.theme.json`;
  anchor.click();
  URL.revokeObjectURL(url);
};

// Desktop folder helpers
const folderError = ref<string | null>(null);

const openThemesFolder = async () => {
  folderError.value = null;
  const res = await window.electronAPI?.openThemesFolder?.();
  if (res && !res.ok && res.error) {
    folderError.value = res.error;
  }
};

const openSnippetsFolder = async () => {
  folderError.value = null;
  const res = await window.electronAPI?.openSnippetsFolder?.();
  if (res && !res.ok && res.error) {
    folderError.value = res.error;
  }
};

// Web CSS snippet modal/editor
const snippetEditorOpen = ref(false);
const editingSnippetId = ref<string | undefined>(undefined);
const snippetNameInput = ref("");
const snippetCssInput = ref("");

const openNewSnippetModal = () => {
  editingSnippetId.value = undefined;
  snippetNameInput.value = "";
  snippetCssInput.value =
    "/* Override --mw-* tokens or host chrome regions */\n:root {\n  \n}\n";
  snippetEditorOpen.value = true;
};

const openEditSnippetModal = (snippet: ThemeSnippet) => {
  editingSnippetId.value = snippet.id;
  snippetNameInput.value = snippet.name;
  snippetCssInput.value = snippet.css;
  snippetEditorOpen.value = true;
};

const closeSnippetModal = () => {
  snippetEditorOpen.value = false;
  editingSnippetId.value = undefined;
};

const saveSnippetModal = () => {
  settingsStore.upsertWebCssSnippet({
    id: editingSnippetId.value,
    name: snippetNameInput.value,
    css: snippetCssInput.value,
  });
  closeSnippetModal();
};

const anySnippetEnabled = computed(() =>
  settingsStore.allCssSnippets.some((s) => s.enabled),
);
</script>

<template>
  <div class="flex flex-col gap-6 pb-6 text-mw-text">
    <!-- Safe Theme Mode Banner -->
    <div
      v-if="settingsStore.safeThemeMode"
      role="status"
      class="mx-2 rounded-lg border border-mw-border bg-mw-warning-bg px-3 py-2.5 text-xs text-mw-warning flex flex-col gap-2"
    >
      <div class="font-semibold">
        Safe theme mode active — custom themes and CSS snippets are bypassed.
      </div>
      <div>
        <button
          type="button"
          class="rounded border border-mw-border bg-mw-elevated px-2.5 py-1 text-xs font-medium text-mw-text hover:bg-mw-hover"
          @click="settingsStore.resetThemeAndDisableSnippets()"
        >
          Reset theme &amp; disable all snippets
        </button>
      </div>
    </div>

    <!-- Appearance Mode & Theme Selection -->
    <SettingsSubsection title="Theme">
      <div class="flex flex-col gap-3">
        <!-- Appearance Mode -->
        <div class="flex flex-row items-center justify-between gap-2 text-sm">
          <label for="appearance-mode" class="font-medium text-mw-text"
            >Appearance mode</label
          >
          <div
            id="appearance-mode"
            role="radiogroup"
            aria-label="Appearance mode"
            class="inline-flex rounded-md border border-mw-border bg-mw-secondary p-0.5"
          >
            <button
              v-for="mode in themeOptions"
              :key="mode"
              type="button"
              role="radio"
              :aria-checked="settingsStore.appearanceMode === mode"
              class="rounded px-2.5 py-1 text-xs font-medium transition-colors"
              :class="
                settingsStore.appearanceMode === mode
                  ? 'bg-mw-accent text-mw-text-on-accent shadow-xs'
                  : 'text-mw-text-secondary hover:bg-mw-hover hover:text-mw-text'
              "
              @click="settingsStore.appearanceMode = mode"
            >
              {{ mode }}
            </button>
          </div>
        </div>

        <!-- Paired Light & Dark Theme Pickers (System Mode) -->
        <template v-if="isSystemMode">
          <div class="flex flex-col gap-2 pt-1">
            <div class="flex items-center justify-between gap-2 text-sm">
              <label for="light-theme-select" class="font-medium text-mw-text"
                >Light theme</label
              >
              <SettingsSelect id="light-theme-select" v-model="lightThemeModel">
                <option
                  v-for="entry in settingsStore.availableLightThemes"
                  :key="entry.definition.id"
                  :value="entry.definition.id"
                >
                  {{ entry.definition.name
                  }}{{
                    entry.source === "desktop"
                      ? " (Folder)"
                      : entry.source === "web"
                        ? " (Custom)"
                        : ""
                  }}
                </option>
              </SettingsSelect>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                v-for="entry in settingsStore.availableLightThemes"
                :key="`light-${entry.definition.id}`"
                type="button"
                class="flex flex-col gap-1.5 rounded-md border p-2 text-left transition-colors"
                :class="
                  settingsStore.lightThemeId === entry.definition.id
                    ? 'border-mw-accent-border bg-mw-accent-subtle ring-1 ring-mw-ring'
                    : 'border-mw-border bg-mw-elevated hover:bg-mw-hover'
                "
                @click="lightThemeModel = entry.definition.id"
              >
                <div class="flex items-center gap-1">
                  <span
                    class="h-3.5 w-3.5 rounded-full border"
                    :style="{
                      backgroundColor: getPreviewColors(entry, 'light').bg,
                      borderColor: getPreviewColors(entry, 'light').border,
                    }"
                  />
                  <span
                    class="h-3.5 w-3.5 rounded-full border"
                    :style="{
                      backgroundColor: getPreviewColors(entry, 'light')
                        .secondary,
                      borderColor: getPreviewColors(entry, 'light').border,
                    }"
                  />
                  <span
                    class="h-3.5 w-3.5 rounded-full"
                    :style="{
                      backgroundColor: getPreviewColors(entry, 'light').accent,
                    }"
                  />
                </div>
                <span class="truncate text-xs font-medium text-mw-text">{{
                  entry.definition.name
                }}</span>
              </button>
            </div>
          </div>

          <div class="flex flex-col gap-2 pt-2 border-t border-mw-border-subtle">
            <div class="flex items-center justify-between gap-2 text-sm">
              <label for="dark-theme-select" class="font-medium text-mw-text"
                >Dark theme</label
              >
              <SettingsSelect id="dark-theme-select" v-model="darkThemeModel">
                <option
                  v-for="entry in settingsStore.availableDarkThemes"
                  :key="entry.definition.id"
                  :value="entry.definition.id"
                >
                  {{ entry.definition.name
                  }}{{
                    entry.source === "desktop"
                      ? " (Folder)"
                      : entry.source === "web"
                        ? " (Custom)"
                        : ""
                  }}
                </option>
              </SettingsSelect>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                v-for="entry in settingsStore.availableDarkThemes"
                :key="`dark-${entry.definition.id}`"
                type="button"
                class="flex flex-col gap-1.5 rounded-md border p-2 text-left transition-colors"
                :class="
                  settingsStore.darkThemeId === entry.definition.id
                    ? 'border-mw-accent-border bg-mw-accent-subtle ring-1 ring-mw-ring'
                    : 'border-mw-border bg-mw-elevated hover:bg-mw-hover'
                "
                @click="darkThemeModel = entry.definition.id"
              >
                <div class="flex items-center gap-1">
                  <span
                    class="h-3.5 w-3.5 rounded-full border"
                    :style="{
                      backgroundColor: getPreviewColors(entry, 'dark').bg,
                      borderColor: getPreviewColors(entry, 'dark').border,
                    }"
                  />
                  <span
                    class="h-3.5 w-3.5 rounded-full border"
                    :style="{
                      backgroundColor: getPreviewColors(entry, 'dark')
                        .secondary,
                      borderColor: getPreviewColors(entry, 'dark').border,
                    }"
                  />
                  <span
                    class="h-3.5 w-3.5 rounded-full"
                    :style="{
                      backgroundColor: getPreviewColors(entry, 'dark').accent,
                    }"
                  />
                </div>
                <span class="truncate text-xs font-medium text-mw-text">{{
                  entry.definition.name
                }}</span>
              </button>
            </div>
          </div>
        </template>

        <!-- Single Theme Picker (Light or Dark Mode) -->
        <template v-else>
          <div class="flex flex-col gap-2 pt-1">
            <div class="flex items-center justify-between gap-2 text-sm">
              <label for="active-theme-select" class="font-medium text-mw-text"
                >Theme</label
              >
              <SettingsSelect
                id="active-theme-select"
                v-model="singleModeSelectedId"
              >
                <option
                  v-for="entry in singleModeThemes"
                  :key="entry.definition.id"
                  :value="entry.definition.id"
                >
                  {{ entry.definition.name
                  }}{{
                    entry.source === "desktop"
                      ? " (Folder)"
                      : entry.source === "web"
                        ? " (Custom)"
                        : ""
                  }}
                </option>
              </SettingsSelect>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                v-for="entry in singleModeThemes"
                :key="`single-${entry.definition.id}`"
                type="button"
                class="flex flex-col gap-1.5 rounded-md border p-2 text-left transition-colors"
                :class="
                  singleModeSelectedId === entry.definition.id
                    ? 'border-mw-accent-border bg-mw-accent-subtle ring-1 ring-mw-ring'
                    : 'border-mw-border bg-mw-elevated hover:bg-mw-hover'
                "
                @click="singleModeSelectedId = entry.definition.id"
              >
                <div class="flex items-center gap-1">
                  <span
                    class="h-3.5 w-3.5 rounded-full border"
                    :style="{
                      backgroundColor: getPreviewColors(
                        entry,
                        singleModeVariant,
                      ).bg,
                      borderColor: getPreviewColors(entry, singleModeVariant)
                        .border,
                    }"
                  />
                  <span
                    class="h-3.5 w-3.5 rounded-full border"
                    :style="{
                      backgroundColor: getPreviewColors(
                        entry,
                        singleModeVariant,
                      ).secondary,
                      borderColor: getPreviewColors(entry, singleModeVariant)
                        .border,
                    }"
                  />
                  <span
                    class="h-3.5 w-3.5 rounded-full"
                    :style="{
                      backgroundColor: getPreviewColors(
                        entry,
                        singleModeVariant,
                      ).accent,
                    }"
                  />
                </div>
                <span class="truncate text-xs font-medium text-mw-text">{{
                  entry.definition.name
                }}</span>
              </button>
            </div>
          </div>
        </template>
      </div>
    </SettingsSubsection>

    <!-- Accent Color Override -->
    <SettingsSubsection
      title="Accent color"
      subtitle="Override the active theme accent across controls, focus rings, and highlights."
    >
      <div class="flex flex-col gap-2.5">
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="preset in ACCENT_PRESETS"
            :key="preset.id"
            type="button"
            :title="preset.label"
            :aria-label="`Set accent color to ${preset.label}`"
            class="h-6 w-6 rounded-full border transition-transform hover:scale-105"
            :class="
              settingsStore.accentOverride?.toLowerCase() ===
              preset.hex.toLowerCase()
                ? 'border-mw-text ring-2 ring-mw-ring ring-offset-1'
                : 'border-mw-border'
            "
            :style="{ backgroundColor: preset.hex }"
            @click="settingsStore.setAccentOverride(preset.hex)"
          />
          <label
            class="ml-auto flex items-center gap-1.5 text-xs text-mw-text-secondary cursor-pointer"
          >
            <span>Custom</span>
            <input
              type="color"
              :value="effectiveAccentHex"
              aria-label="Custom accent color picker"
              class="h-6 w-8 cursor-pointer rounded border border-mw-border bg-mw-primary p-0.5"
              @input="onAccentColorInput"
            />
          </label>
        </div>
        <div class="flex items-center justify-between text-xs">
          <span class="font-mono text-mw-text-muted">
            {{
              settingsStore.accentOverride
                ? `Override: ${settingsStore.accentOverride}`
                : `Theme default (${effectiveAccentHex})`
            }}
          </span>
          <button
            type="button"
            :disabled="!settingsStore.accentOverride"
            class="rounded border border-mw-border bg-mw-elevated px-2 py-1 text-xs font-medium text-mw-text hover:bg-mw-hover disabled:opacity-45 disabled:cursor-not-allowed"
            @click="settingsStore.setAccentOverride(null)"
          >
            Reset to theme default
          </button>
        </div>
      </div>
    </SettingsSubsection>

    <!-- Custom Themes -->
    <SettingsSubsection
      title="Custom themes"
      subtitle="Import or export theme.json files, or edit local themes on desktop."
    >
      <div class="flex flex-col gap-2.5">
        <div class="flex flex-wrap items-center gap-2">
          <input
            ref="themeFileInput"
            type="file"
            accept=".json,application/json"
            class="hidden"
            @change="onThemeFileSelected"
          />
          <button
            type="button"
            class="rounded-md bg-mw-accent px-2.5 py-1.5 text-xs font-medium text-mw-text-on-accent hover:bg-mw-accent-hover"
            @click="triggerThemeFileImport"
          >
            Import theme JSON
          </button>
          <button
            type="button"
            class="rounded-md border border-mw-border bg-mw-elevated px-2.5 py-1.5 text-xs font-medium text-mw-text hover:bg-mw-hover"
            @click="showPasteThemeForm = !showPasteThemeForm"
          >
            {{ showPasteThemeForm ? "Hide JSON editor" : "Paste JSON" }}
          </button>
          <button
            type="button"
            class="rounded-md border border-mw-border bg-mw-elevated px-2.5 py-1.5 text-xs font-medium text-mw-text hover:bg-mw-hover"
            @click="exportCurrentTheme"
          >
            Export current theme
          </button>
          <template v-if="desktopMode">
            <button
              type="button"
              class="rounded-md border border-mw-border bg-mw-elevated px-2.5 py-1.5 text-xs font-medium text-mw-text hover:bg-mw-hover"
              @click="openThemesFolder"
            >
              Open themes folder
            </button>
            <button
              type="button"
              class="rounded-md border border-mw-border bg-mw-elevated px-2 py-1.5 text-xs font-medium text-mw-text-secondary hover:bg-mw-hover hover:text-mw-text"
              @click="settingsStore.refreshDesktopTheming()"
            >
              Reload
            </button>
          </template>
        </div>

        <div
          v-if="showPasteThemeForm"
          class="flex flex-col gap-2 rounded-md border border-mw-border bg-mw-primary p-2"
        >
          <textarea
            v-model="pasteThemeJson"
            rows="6"
            placeholder='{"schemaVersion":1,"id":"my-theme","name":"My Theme","variants":{...}}'
            class="w-full rounded border border-mw-border bg-mw-secondary p-2 font-mono text-xs text-mw-text focus:outline-none focus:ring-1 focus:ring-mw-ring"
          />
          <div class="flex justify-end gap-2">
            <button
              type="button"
              class="rounded border border-mw-border bg-mw-elevated px-2.5 py-1 text-xs text-mw-text hover:bg-mw-hover"
              @click="showPasteThemeForm = false"
            >
              Cancel
            </button>
            <button
              type="button"
              class="rounded bg-mw-accent px-2.5 py-1 text-xs font-medium text-mw-text-on-accent hover:bg-mw-accent-hover"
              @click="submitPastedThemeJson"
            >
              Import
            </button>
          </div>
        </div>

        <div
          v-if="importFeedback"
          role="status"
          class="rounded-md px-2.5 py-1.5 text-xs"
          :class="
            importFeedback.kind === 'error'
              ? 'bg-mw-error-bg text-mw-error'
              : 'bg-mw-success-bg text-mw-success'
          "
        >
          <div>{{ importFeedback.message }}</div>
          <ul
            v-if="importFeedback.warnings && importFeedback.warnings.length"
            class="mt-1 list-disc pl-4 text-mw-warning"
          >
            <li v-for="(w, i) in importFeedback.warnings" :key="i">{{ w }}</li>
          </ul>
        </div>

        <!-- Imported Web Custom Themes List -->
        <div
          v-if="settingsStore.customThemes.length > 0"
          class="flex flex-col divide-y divide-mw-border-subtle rounded-md border border-mw-border bg-mw-primary"
        >
          <div
            v-for="custom in settingsStore.customThemes"
            :key="custom.id"
            class="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
          >
            <div class="flex flex-col min-w-0">
              <span class="truncate font-medium text-mw-text">{{
                custom.name
              }}</span>
              <span class="truncate font-mono text-mw-text-muted">{{
                custom.id
              }}</span>
            </div>
            <button
              type="button"
              class="rounded px-2 py-0.5 text-xs text-mw-error hover:bg-mw-error-bg"
              @click="settingsStore.removeCustomTheme(custom.id)"
            >
              Remove
            </button>
          </div>
        </div>

        <!-- Desktop Discovery Status -->
        <div
          v-if="desktopMode"
          class="flex flex-col gap-1 text-xs text-mw-text-muted"
        >
          <div>
            Folder themes loaded: {{ settingsStore.desktopThemes.length }}
            <span v-if="settingsStore.desktopThemesFolder" class="font-mono">
              ({{ settingsStore.desktopThemesFolder }})
            </span>
          </div>
          <div
            v-for="err in settingsStore.desktopThemeErrors"
            :key="err.path"
            class="rounded bg-mw-error-bg px-2 py-1 text-mw-error"
          >
            {{ err.path }}: {{ err.message }}
          </div>
        </div>
        <div
          v-if="folderError"
          class="rounded bg-mw-error-bg px-2 py-1 text-xs text-mw-error"
        >
          {{ folderError }}
        </div>
      </div>
    </SettingsSubsection>

    <!-- CSS Snippets -->
    <SettingsSubsection
      title="CSS snippets"
      subtitle="Host chrome and editor CSS overrides. Snippets are never injected into view iframes."
    >
      <div class="flex flex-col gap-2.5">
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="rounded-md bg-mw-accent px-2.5 py-1.5 text-xs font-medium text-mw-text-on-accent hover:bg-mw-accent-hover"
            @click="openNewSnippetModal"
          >
            Add CSS snippet
          </button>
          <template v-if="desktopMode">
            <button
              type="button"
              class="rounded-md border border-mw-border bg-mw-elevated px-2.5 py-1.5 text-xs font-medium text-mw-text hover:bg-mw-hover"
              @click="openSnippetsFolder"
            >
              Open snippets folder
            </button>
            <button
              type="button"
              class="rounded-md border border-mw-border bg-mw-elevated px-2 py-1.5 text-xs font-medium text-mw-text-secondary hover:bg-mw-hover hover:text-mw-text"
              @click="settingsStore.refreshDesktopTheming()"
            >
              Reload
            </button>
          </template>
          <button
            type="button"
            :disabled="!anySnippetEnabled"
            class="ml-auto rounded-md border border-mw-border bg-mw-elevated px-2.5 py-1.5 text-xs font-medium text-mw-text hover:bg-mw-hover disabled:opacity-45 disabled:cursor-not-allowed"
            @click="settingsStore.disableAllCssSnippets()"
          >
            Disable all snippets
          </button>
        </div>

        <div
          v-if="settingsStore.allCssSnippets.length === 0"
          class="rounded-md border border-dashed border-mw-border px-3 py-3 text-xs text-mw-text-muted"
        >
          No CSS snippets yet.
          {{
            desktopMode
              ? "Add a .css file to your snippets folder or create one here."
              : "Click Add CSS snippet to customize --mw-* variables or layout styles."
          }}
        </div>

        <div
          v-else
          class="flex flex-col divide-y divide-mw-border-subtle rounded-md border border-mw-border bg-mw-primary"
        >
          <div
            v-for="snippet in settingsStore.allCssSnippets"
            :key="snippet.id"
            class="flex items-center justify-between gap-2 px-2.5 py-2 text-xs"
          >
            <div class="flex items-center gap-2 min-w-0">
              <span class="truncate font-medium text-mw-text">{{
                snippet.name
              }}</span>
              <span
                class="shrink-0 rounded bg-mw-secondary px-1.5 py-0.5 text-[10px] font-medium text-mw-text-muted"
              >
                {{ snippet.source === "desktop-folder" ? "Folder" : "Web" }}
              </span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <template v-if="snippet.source === 'web-storage'">
                <button
                  type="button"
                  class="rounded px-1.5 py-0.5 text-mw-text-secondary hover:bg-mw-hover hover:text-mw-text"
                  @click="openEditSnippetModal(snippet)"
                >
                  Edit
                </button>
                <button
                  type="button"
                  class="rounded px-1.5 py-0.5 text-mw-error hover:bg-mw-error-bg"
                  @click="settingsStore.removeWebCssSnippet(snippet.id)"
                >
                  Delete
                </button>
              </template>
              <Switch
                :model-value="snippet.enabled"
                @update:model-value="
                  (val: boolean) =>
                    settingsStore.setCssSnippetEnabled(snippet.id, val)
                "
              />
            </div>
          </div>
        </div>

        <div
          v-for="err in settingsStore.desktopSnippetErrors"
          :key="err.path"
          class="rounded bg-mw-error-bg px-2 py-1 text-xs text-mw-error"
        >
          {{ err.path }}: {{ err.message }}
        </div>

        <!-- Web Add / Edit CSS Snippet Modal -->
        <div
          v-if="snippetEditorOpen"
          data-mw-region="dialog"
          role="dialog"
          aria-modal="true"
          aria-label="Edit CSS snippet"
          class="fixed inset-0 z-50 flex items-center justify-center bg-mw-backdrop p-4"
        >
          <div
            class="w-full max-w-lg rounded-lg border border-mw-border bg-mw-dialog p-4 shadow-lg flex flex-col gap-3"
          >
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-semibold text-mw-text">
                {{ editingSnippetId ? "Edit CSS snippet" : "Add CSS snippet" }}
              </h3>
              <button
                type="button"
                class="rounded px-2 py-0.5 text-xs text-mw-text-muted hover:bg-mw-hover hover:text-mw-text"
                @click="closeSnippetModal"
              >
                Close
              </button>
            </div>
            <div class="flex flex-col gap-1">
              <label
                for="css-snippet-name"
                class="text-xs font-medium text-mw-text-secondary"
                >Name</label
              >
              <input
                id="css-snippet-name"
                v-model="snippetNameInput"
                type="text"
                placeholder="compact-sidebar"
                class="rounded border border-mw-border bg-mw-primary px-2.5 py-1.5 text-xs text-mw-text focus:outline-none focus:ring-1 focus:ring-mw-ring"
              />
            </div>
            <div class="flex flex-col gap-1">
              <label
                for="css-snippet-body"
                class="text-xs font-medium text-mw-text-secondary"
                >CSS</label
              >
              <textarea
                id="css-snippet-body"
                v-model="snippetCssInput"
                rows="8"
                class="w-full rounded border border-mw-border bg-mw-primary p-2 font-mono text-xs text-mw-text focus:outline-none focus:ring-1 focus:ring-mw-ring"
              />
            </div>
            <div class="flex justify-end gap-2">
              <button
                type="button"
                class="rounded border border-mw-border bg-mw-elevated px-3 py-1.5 text-xs font-medium text-mw-text hover:bg-mw-hover"
                @click="closeSnippetModal"
              >
                Cancel
              </button>
              <button
                type="button"
                class="rounded bg-mw-accent px-3 py-1.5 text-xs font-medium text-mw-text-on-accent hover:bg-mw-accent-hover"
                @click="saveSnippetModal"
              >
                Save snippet
              </button>
            </div>
          </div>
        </div>
      </div>
    </SettingsSubsection>

    <!-- General & New Tab options -->
    <SettingsSubsection v-if="ists || hostedServicesEnabled">
      <div class="flex flex-col gap-2">
        <div class="mx-2 flex font-bold text-sm" v-if="ists">
          <label for="useSidebarScroller" class="mr-auto"
            >Use sidebar scroller</label
          >
          <Switch v-model="settingsStore.useSidebarScroller"></Switch>
        </div>
      </div>
      <div class="flex flex-col text-sm" v-if="hostedServicesEnabled">
        <div class="flex flex-row items-center justify-center">
          <label for="showMarkwhenUpdates" class="mr-auto font-medium"
            >Show markwhen updates on new tab page</label
          >
          <Switch
            id="showMarkwhenUpdates"
            v-model="settingsStore.showMarkwhenUpdates"
          ></Switch>
        </div>
      </div>
    </SettingsSubsection>

    <!-- Sidebar visibility -->
    <SettingsSubsection title="Sidebar">
      <div class="flex flex-col text-sm gap-2">
        <div class="flex flex-row items-center justify-center">
          <label for="showTabs" class="mr-auto font-medium">Tabs</label>
          <Switch id="showTabs" v-model="settingsStore.showTabs"></Switch>
        </div>
        <div class="flex flex-row items-center justify-center">
          <label for="showFiles" class="mr-auto font-medium">Files</label>
          <Switch id="showFiles" v-model="settingsStore.showFiles"></Switch>
        </div>
        <div
          v-if="productUi.cloudSidebar"
          class="flex flex-row items-center justify-center"
        >
          <label for="showCloudTimelines" class="mr-auto font-medium">{{
            productName
          }}</label>
          <Switch
            id="showCloudTimelines"
            v-model="settingsStore.showCloudTimelines"
          ></Switch>
        </div>
      </div>
    </SettingsSubsection>
  </div>
</template>
