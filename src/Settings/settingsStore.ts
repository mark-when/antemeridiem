import { useMediaQuery } from "@vueuse/core";
import { defineStore } from "pinia";
import { computed, ref, watchEffect } from "vue";
import {
  themeOptions,
  type Theme,
  type Snippets,
  type Keyboard,
  type EditorAppearance,
  type EditorAppearanceEntry,
} from "./settings.types";
import { getCommunityCommands } from "./getCommunityCommands";
import type { CommunityCommand } from "@/Commands/commands.types";
import { clearOldLocalStorage } from "@/Storage/getDrafts";
import type { FileType } from "@/Storage/Storager";

const getSettings = () => {
  const savedSettings = localStorage.getItem("settings");
  if (savedSettings) {
    return JSON.parse(savedSettings);
  }
};

const possibleFonts = [
  "iA-Mono",
  "iA-Duo",
  "iA-Quattro",
  "Virgil",
  "system-ui",
];

export * from "./settingsNavigation";

export const useSettingsStore = defineStore("appSettings", () => {
  const theme = ref<Theme>("System");
  const defaultEditorAppearance: EditorAppearance = {
    defaults: {
      font: "iA-Mono",
      fontSize: 14,
    },
    byFileType: {
      markdown: {
        font: "system-ui",
        fontSize: 14,
      },
    },
  };
  const editorAppearance = ref<EditorAppearance>(defaultEditorAppearance);
  // Register the remote face only while an editor setting opts into it.
  if (typeof FontFace !== "undefined" && document.fonts) {
    let virgil: FontFace | undefined;
    watchEffect((onCleanup) => {
      const { defaults, byFileType } = editorAppearance.value;
      const selected = [defaults, ...Object.values(byFileType)].some(
        (entry) => entry?.font === "Virgil"
      );
      if (!selected) return;
      const face = (virgil ??= new FontFace(
        "Virgil",
        'url("https://excalidraw.com/Virgil.woff2")'
      ));
      document.fonts.add(face);
      onCleanup(() => document.fonts.delete(face));
    });
  }
  const clampFontSize = (value: number) => Math.max(8, Math.min(20, value));
  const convertLegacyPercentToPt = (value: number) =>
    Math.round((value / 100) * 12);
  const normalizeAppearanceEntry = (
    entry: Partial<EditorAppearanceEntry> | undefined,
    fallback: EditorAppearanceEntry
  ): EditorAppearanceEntry => {
    return {
      font:
        typeof entry?.font === "string" && possibleFonts.includes(entry.font)
          ? entry.font
          : fallback.font,
      fontSize:
        typeof entry?.fontSize === "number"
          ? clampFontSize(entry.fontSize)
          : fallback.fontSize,
    };
  };
  const normalizeAppearanceOverride = (
    entry: Partial<EditorAppearanceEntry> | undefined
  ): Partial<EditorAppearanceEntry> => {
    const normalized: Partial<EditorAppearanceEntry> = {};
    if (typeof entry?.font === "string" && possibleFonts.includes(entry.font)) {
      normalized.font = entry.font;
    }
    if (typeof entry?.fontSize === "number") {
      normalized.fontSize = clampFontSize(entry.fontSize);
    }
    return normalized;
  };
  const editorFontSize = computed({
    get: () => editorAppearance.value.defaults.fontSize,
    set: (value) => {
      editorAppearance.value.defaults.fontSize = clampFontSize(Number(value));
    },
  });
  const snippets = ref<Snippets>({});
  const keyboard = ref<Keyboard>({ defaultKeymap: "default" });
  const font = computed({
    get: () => editorAppearance.value.defaults.font,
    set: (value) => {
      if (typeof value === "string" && possibleFonts.includes(value)) {
        editorAppearance.value.defaults.font = value;
      }
    },
  });
  const viewUrls = ref<string[]>([]);
  const commands = ref<Record<string, Record<string, any>>>({});
  const loadedCommunityCommands = ref<CommunityCommand[]>([]);
  const communityCommands = ref<Record<string, Record<string, any>>>({});
  const eventSpacers = ref(false);
  const useSidebarScroller = ref(true);
  const showSidebar = ref(true);
  const showRightSidebar = ref(false);
  const showTabs = ref(true);
  const showFiles = ref(true);
  const showCloudTimelines = ref(true);
  const collapseOld = ref(false);
  const autosave = ref(true);
  const showMarkwhenUpdates = ref(true);
  const incrementalParsing = ref(false);

  const updateCommunityCommands = async () => {
    loadedCommunityCommands.value = await getCommunityCommands();
    for (const c of loadedCommunityCommands.value) {
      if (communityCommands.value[c.name]) {
        communityCommands.value[c.name] = c;
      }
    }
  };

  const defaultVisualizationUrl = ref<string>();
  const savedSettings = getSettings();
  if (savedSettings) {
    if (savedSettings.editorAppearance) {
      const normalizedDefaults = normalizeAppearanceEntry(
        savedSettings.editorAppearance.defaults,
        defaultEditorAppearance.defaults
      );
      const normalizedByFileType: EditorAppearance["byFileType"] = {
        ...defaultEditorAppearance.byFileType,
      };
      for (const fileType of [
        "markwhen",
        "markdown",
        "plaintext",
      ] as const) {
        const override = normalizeAppearanceOverride(
          savedSettings.editorAppearance.byFileType?.[fileType]
        );
        if (Object.keys(override).length) {
          normalizedByFileType[fileType] = {
            ...(normalizedByFileType[fileType] || {}),
            ...override,
          };
        }
      }
      editorAppearance.value = {
        defaults: normalizedDefaults,
        byFileType: normalizedByFileType,
      };
    } else {
      if (typeof savedSettings.editorFontSize !== "undefined") {
        const legacyValue = Number(savedSettings.editorFontSize);
        const convertedValue =
          legacyValue > 30
            ? convertLegacyPercentToPt(legacyValue)
            : legacyValue;
        editorAppearance.value.defaults.fontSize = clampFontSize(
          convertedValue
        );
      }
      if (
        typeof savedSettings.font === "string" &&
        possibleFonts.includes(savedSettings.font)
      ) {
        editorAppearance.value.defaults.font = savedSettings.font;
      }
    }
    if (savedSettings.theme && themeOptions.includes(savedSettings.theme)) {
      theme.value = savedSettings.theme;
    }
    if (
      !!savedSettings.snippets &&
      typeof savedSettings.snippets === "object"
    ) {
      snippets.value = savedSettings.snippets;
    }
    if (typeof savedSettings.eventSpacers !== "undefined") {
      eventSpacers.value = !!savedSettings.eventSpacers;
    }
    if (!!savedSettings.viewUrls && Array.isArray(savedSettings.viewUrls)) {
      viewUrls.value = savedSettings.viewUrls;
    }
    if (typeof savedSettings.defaultVisualizationUrl === "string") {
      defaultVisualizationUrl.value = savedSettings.defaultVisualizationUrl;
    }
    if (!!savedSettings.keyboard) {
      keyboard.value = savedSettings.keyboard;
    }
    if (!!savedSettings.commands) {
      commands.value = savedSettings.commands;
    }
    if (!!savedSettings.communityCommands) {
      communityCommands.value = savedSettings.communityCommands;
    }
    if (typeof savedSettings.useSidebarScroller !== "undefined") {
      useSidebarScroller.value = !savedSettings.useSidebarScroller;
    }
    if (typeof savedSettings.showSidebar !== "undefined") {
      showSidebar.value = savedSettings.showSidebar;
    }
    if (typeof savedSettings.showRightSidebar !== "undefined") {
      showRightSidebar.value = savedSettings.showRightSidebar;
    }
    if (typeof savedSettings.showTabs === "boolean") {
      showTabs.value = savedSettings.showTabs;
    }
    if (typeof savedSettings.showFiles === "boolean") {
      showFiles.value = savedSettings.showFiles;
    }
    if (typeof savedSettings.showCloudTimelines === "boolean") {
      showCloudTimelines.value = savedSettings.showCloudTimelines;
    }
    if (typeof savedSettings.collapseOld !== "undefined") {
      collapseOld.value = savedSettings.collapseOld;
    }
    if (typeof savedSettings.autosave !== "undefined") {
      autosave.value = savedSettings.autosave;
    }
    if (typeof savedSettings.showMarkwhenUpdates !== "undefined") {
      showMarkwhenUpdates.value = savedSettings.showMarkwhenUpdates;
    }
    if (typeof savedSettings.incrementalParsing !== "undefined") {
      incrementalParsing.value = savedSettings.incrementalParsing;
    }
  }
  const mediaQueryDarkMode = useMediaQuery("(prefers-color-scheme: dark)");

  const toggleDarkMode = () => {
    if (theme.value === "System") {
      theme.value = "Dark";
    } else if (theme.value === "Dark") {
      theme.value = "Light";
    } else {
      theme.value = "System";
    }
  };

  const inferredDarkMode = computed(() => {
    if (theme.value !== "System") {
      return theme.value === "Dark";
    }
    if (typeof window === "undefined" || !window) {
      return false;
    }
    return mediaQueryDarkMode.value;
  });

  watchEffect(() => {
    const saveSettings = () =>
      localStorage.setItem(
        "settings",
        JSON.stringify({
          version: 1,
          theme: theme.value,
          font: font.value,
          editorFontSize: editorFontSize.value,
          editorAppearance: editorAppearance.value,
          eventSpacers: eventSpacers.value,
          snippets: snippets.value,
          viewUrls: viewUrls.value,
          defaultVisualizationUrl: defaultVisualizationUrl.value,
          keyboard: keyboard.value,
          commands: commands.value,
          communityCommands: communityCommands.value,
          useSidebarScroller: !useSidebarScroller.value,
          showSidebar: showSidebar.value,
          showRightSidebar: showRightSidebar.value,
          showTabs: showTabs.value,
          showFiles: showFiles.value,
          showCloudTimelines: showCloudTimelines.value,
          collapseOld: collapseOld.value,
          autosave: autosave.value,
          showMarkwhenUpdates: showMarkwhenUpdates.value,
          incrementalParsing: incrementalParsing.value,
        })
      );
    try {
      saveSettings();
    } catch (e) {
      if (clearOldLocalStorage()) {
        saveSettings();
      } else {
        console.error(e);
      }
    }
  });

  const showingDialog = ref(false);
  const currentSettingIndex = ref(0);

  const resolveEditorAppearance = (fileType?: FileType) => {
    const defaults = editorAppearance.value.defaults;
    if (!fileType) {
      return defaults;
    }
    const override = editorAppearance.value.byFileType[fileType];
    return {
      font: override?.font ?? defaults.font,
      fontSize: override?.fontSize ?? defaults.fontSize,
    };
  };

  const updateEditorAppearance = (
    target: "defaults" | FileType,
    patch: Partial<EditorAppearanceEntry>
  ) => {
    if (target === "defaults") {
      const normalized = normalizeAppearanceEntry(
        patch,
        editorAppearance.value.defaults
      );
      editorAppearance.value.defaults = {
        ...editorAppearance.value.defaults,
        ...normalized,
      };
      return;
    }
    const current = editorAppearance.value.byFileType[target] ?? {};
    const normalized = normalizeAppearanceOverride(patch);
    editorAppearance.value.byFileType[target] = {
      ...current,
      ...normalized,
    };
  };

  return {
    showingDialog,
    currentSettingIndex,
    theme,
    editorFontSize,
    eventSpacers,
    inferredDarkMode,
    snippets,
    toggleDarkMode,
    editorFont: font,
    editorAppearance,
    resolveEditorAppearance,
    updateEditorAppearance,
    viewUrls,
    defaultVisualizationUrl,
    keyboard,
    commands,
    communityCommands,
    updateCommunityCommands,
    loadedCommunityCommands,
    useSidebarScroller,
    showSidebar,
    showRightSidebar,
    showTabs,
    showFiles,
    showCloudTimelines,
    collapseOld,
    autosave,
    showMarkwhenUpdates,
    incrementalParsing,
  };
});
