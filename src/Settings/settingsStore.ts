import { useMediaQuery } from "@vueuse/core";
import { defineStore } from "pinia";
import { computed, ref, watchEffect } from "vue";
import {
  themeOptions,
  type AppearanceMode,
  type Theme,
  type Snippets,
  type Keyboard,
  type EditorAppearance,
  type EditorAppearanceEntry,
  type StoredWebCssSnippet,
} from "./settings.types";
import { getCommunityCommands } from "./getCommunityCommands";
import type { CommunityCommand } from "@/Commands/commands.types";
import { clearOldLocalStorage } from "@/Storage/getDrafts";
import type { FileType } from "@/Storage/Storager";
import {
  BUILTIN_THEMES,
  DEFAULT_THEME_DEFINITION,
  isSafeThemeModeEnabled,
  parseHexColor,
  parseThemeDefinition,
  resolveThemeVariant,
  serializeThemeDefinition,
  toViewThemePayload,
  type ParseOutcome,
  type ResolvedTheme,
  type ThemeDefinition,
  type ThemeSnippet,
  type ThemeVariantKey,
  type ViewThemePayload,
} from "@/Theme";
import type {
  DesktopDiscoveryError,
  DesktopSnippetEntry,
  DesktopThemeEntry,
} from "@/types/desktopElectron";

export type ThemeCatalogEntry = {
  definition: ThemeDefinition;
  source: "builtin" | "desktop" | "web";
  companionCss?: string;
  sourcePath?: string;
  warnings: string[];
};

const getSettings = () => {
  try {
    const savedSettings = localStorage.getItem("settings");
    if (savedSettings) {
      return JSON.parse(savedSettings);
    }
  } catch (e) {
    console.error("Failed to read saved settings", e);
  }
  return undefined;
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
  const appearanceMode = ref<AppearanceMode>("System");
  const lightThemeId = ref<string>("default");
  const darkThemeId = ref<string>("default");
  const accentOverride = ref<string | null>(null);
  const customThemes = ref<ThemeDefinition[]>([]);
  const desktopThemes = ref<DesktopThemeEntry[]>([]);
  const desktopThemesFolder = ref<string | null>(null);
  const desktopThemeErrors = ref<DesktopDiscoveryError[]>([]);

  const webCssSnippets = ref<StoredWebCssSnippet[]>([]);
  const desktopCssSnippets = ref<DesktopSnippetEntry[]>([]);
  const desktopSnippetsFolder = ref<string | null>(null);
  const desktopSnippetErrors = ref<DesktopDiscoveryError[]>([]);
  const enabledSnippetIds = ref<Record<string, boolean>>({});
  const safeThemeMode = ref<boolean>(isSafeThemeModeEnabled());

  // Legacy alias kept in sync with appearanceMode for backwards compatibility.
  const theme = computed<Theme>({
    get: () => appearanceMode.value,
    set: (value) => {
      if (themeOptions.includes(value)) {
        appearanceMode.value = value;
      }
    },
  });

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
        (entry) => entry?.font === "Virgil",
      );
      if (!selected) return;
      const face = (virgil ??= new FontFace(
        "Virgil",
        'url("https://excalidraw.com/Virgil.woff2")',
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
    fallback: EditorAppearanceEntry,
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
    entry: Partial<EditorAppearanceEntry> | undefined,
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
        defaultEditorAppearance.defaults,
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
          savedSettings.editorAppearance.byFileType?.[fileType],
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
        editorAppearance.value.defaults.fontSize =
          clampFontSize(convertedValue);
      }
      if (
        typeof savedSettings.font === "string" &&
        possibleFonts.includes(savedSettings.font)
      ) {
        editorAppearance.value.defaults.font = savedSettings.font;
      }
    }

    // Appearance mode with clean migration from legacy `settings.theme`
    if (
      typeof savedSettings.appearanceMode === "string" &&
      themeOptions.includes(savedSettings.appearanceMode)
    ) {
      appearanceMode.value = savedSettings.appearanceMode;
    } else if (
      typeof savedSettings.theme === "string" &&
      themeOptions.includes(savedSettings.theme)
    ) {
      appearanceMode.value = savedSettings.theme;
    }

    if (
      typeof savedSettings.lightThemeId === "string" &&
      savedSettings.lightThemeId.trim()
    ) {
      lightThemeId.value = savedSettings.lightThemeId.trim();
    }
    if (
      typeof savedSettings.darkThemeId === "string" &&
      savedSettings.darkThemeId.trim()
    ) {
      darkThemeId.value = savedSettings.darkThemeId.trim();
    }
    if (
      typeof savedSettings.accentOverride === "string" &&
      parseHexColor(savedSettings.accentOverride)
    ) {
      accentOverride.value = savedSettings.accentOverride.trim();
    }
    if (Array.isArray(savedSettings.customThemes)) {
      const validCustom: ThemeDefinition[] = [];
      for (const rawTheme of savedSettings.customThemes) {
        const parsed = parseThemeDefinition(rawTheme);
        if (parsed.ok && parsed.value.id !== "default") {
          validCustom.push(parsed.value);
        }
      }
      customThemes.value = validCustom;
    }
    if (Array.isArray(savedSettings.cssSnippets)) {
      webCssSnippets.value = savedSettings.cssSnippets.filter(
        (item: unknown): item is StoredWebCssSnippet =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as StoredWebCssSnippet).id === "string" &&
          typeof (item as StoredWebCssSnippet).name === "string" &&
          typeof (item as StoredWebCssSnippet).css === "string",
      );
    }
    if (
      savedSettings.enabledSnippetIds &&
      typeof savedSettings.enabledSnippetIds === "object" &&
      !Array.isArray(savedSettings.enabledSnippetIds)
    ) {
      const nextEnabled: Record<string, boolean> = {};
      for (const [key, value] of Object.entries(
        savedSettings.enabledSnippetIds,
      )) {
        if (typeof value === "boolean") {
          nextEnabled[key] = value;
        }
      }
      enabledSnippetIds.value = nextEnabled;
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
    if (appearanceMode.value === "System") {
      appearanceMode.value = "Dark";
    } else if (appearanceMode.value === "Dark") {
      appearanceMode.value = "Light";
    } else {
      appearanceMode.value = "System";
    }
  };

  const preferredVariant = computed<ThemeVariantKey>(() => {
    if (appearanceMode.value === "Dark") {
      return "dark";
    }
    if (appearanceMode.value === "Light") {
      return "light";
    }
    if (typeof window === "undefined" || !window) {
      return "light";
    }
    return mediaQueryDarkMode.value ? "dark" : "light";
  });

  const themeCatalog = computed<ThemeCatalogEntry[]>(() => {
    const byId = new Map<string, ThemeCatalogEntry>();
    for (const def of BUILTIN_THEMES) {
      byId.set(def.id, {
        definition: def,
        source: "builtin",
        ...(def.css ? { companionCss: def.css } : {}),
        warnings: [],
      });
    }
    for (const entry of desktopThemes.value) {
      if (entry.definition.id === "default") continue;
      byId.set(entry.definition.id, {
        definition: entry.definition,
        source: "desktop",
        companionCss: entry.companionCss,
        sourcePath: entry.sourcePath,
        warnings: entry.warnings,
      });
    }
    for (const def of customThemes.value) {
      if (def.id === "default") continue;
      if (!byId.has(def.id) || byId.get(def.id)?.source === "web") {
        byId.set(def.id, {
          definition: def,
          source: "web",
          warnings: [],
        });
      }
    }
    return Array.from(byId.values());
  });

  const availableLightThemes = computed(() =>
    themeCatalog.value.filter((entry) =>
      Boolean(entry.definition.variants.light),
    ),
  );

  const availableDarkThemes = computed(() =>
    themeCatalog.value.filter((entry) =>
      Boolean(entry.definition.variants.dark),
    ),
  );

  const findThemeEntry = (id: string): ThemeCatalogEntry | undefined =>
    themeCatalog.value.find((entry) => entry.definition.id === id);

  const activeThemeId = computed<string>(() =>
    preferredVariant.value === "dark" ? darkThemeId.value : lightThemeId.value,
  );

  const activeThemeEntry = computed<ThemeCatalogEntry>(() => {
    if (safeThemeMode.value) {
      return {
        definition: DEFAULT_THEME_DEFINITION,
        source: "builtin",
        warnings: [],
      };
    }
    return (
      findThemeEntry(activeThemeId.value) ?? {
        definition: DEFAULT_THEME_DEFINITION,
        source: "builtin",
        ...(DEFAULT_THEME_DEFINITION.css
          ? { companionCss: DEFAULT_THEME_DEFINITION.css }
          : {}),
        warnings: [],
      }
    );
  });

  const resolvedTheme = computed<ResolvedTheme>(() => {
    if (safeThemeMode.value) {
      return resolveThemeVariant(
        DEFAULT_THEME_DEFINITION,
        preferredVariant.value,
      );
    }
    return resolveThemeVariant(
      activeThemeEntry.value.definition,
      preferredVariant.value,
      { accentOverride: accentOverride.value },
    );
  });

  const viewThemePayload = computed<ViewThemePayload>(() =>
    toViewThemePayload(resolvedTheme.value),
  );

  const inferredDarkMode = computed<boolean>(() => resolvedTheme.value.isDark);

  const activeThemeCompanionCss = computed<string[]>(() => {
    if (safeThemeMode.value) {
      return [];
    }
    return activeThemeEntry.value.companionCss
      ? [activeThemeEntry.value.companionCss]
      : [];
  });

  const allCssSnippets = computed<ThemeSnippet[]>(() => {
    const desktopList: ThemeSnippet[] = desktopCssSnippets.value.map((s) => ({
      id: s.id,
      name: s.name,
      css: s.css,
      enabled: Boolean(enabledSnippetIds.value[s.id]),
      source: "desktop-folder",
    }));
    const webList: ThemeSnippet[] = webCssSnippets.value.map((s) => ({
      id: s.id,
      name: s.name,
      css: s.css,
      enabled: Boolean(enabledSnippetIds.value[s.id]),
      source: "web-storage",
    }));
    return [...desktopList, ...webList];
  });

  const enabledCssSnippets = computed<ThemeSnippet[]>(() => {
    if (safeThemeMode.value) {
      return [];
    }
    return allCssSnippets.value.filter((snippet) => snippet.enabled);
  });

  const selectLightTheme = (
    id: string,
    options?: { autoPair?: boolean },
  ) => {
    const entry = findThemeEntry(id);
    if (!entry) return;
    const wasPaired = lightThemeId.value === darkThemeId.value;
    lightThemeId.value = entry.definition.id;
    if (
      options?.autoPair &&
      wasPaired &&
      Boolean(entry.definition.variants.dark)
    ) {
      darkThemeId.value = entry.definition.id;
    }
  };

  const selectDarkTheme = (
    id: string,
    options?: { autoPair?: boolean },
  ) => {
    const entry = findThemeEntry(id);
    if (!entry) return;
    const wasPaired = lightThemeId.value === darkThemeId.value;
    darkThemeId.value = entry.definition.id;
    if (
      options?.autoPair &&
      wasPaired &&
      Boolean(entry.definition.variants.light)
    ) {
      lightThemeId.value = entry.definition.id;
    }
  };

  const selectThemeForCurrentMode = (id: string) => {
    if (preferredVariant.value === "dark") {
      selectDarkTheme(id, { autoPair: true });
    } else {
      selectLightTheme(id, { autoPair: true });
    }
  };

  const setAccentOverride = (hex: string | null) => {
    if (hex === null || hex.trim() === "") {
      accentOverride.value = null;
      return;
    }
    if (parseHexColor(hex)) {
      accentOverride.value = hex.trim();
    }
  };

  const importCustomTheme = (
    input: string | unknown,
  ): ParseOutcome<ThemeDefinition> => {
    let raw: unknown = input;
    if (typeof input === "string") {
      try {
        raw = JSON.parse(input);
      } catch (err) {
        return {
          ok: false,
          errors: [
            err instanceof Error
              ? `Invalid JSON: ${err.message}`
              : "Invalid JSON.",
          ],
          warnings: [],
        };
      }
    }

    const parsed = parseThemeDefinition(raw);
    if (!parsed.ok) {
      return parsed;
    }
    if (parsed.value.id === "default") {
      return {
        ok: false,
        errors: ['Custom themes cannot reuse the reserved "default" id.'],
        warnings: parsed.warnings,
      };
    }

    const next = customThemes.value.filter((t) => t.id !== parsed.value.id);
    next.push(parsed.value);
    customThemes.value = next;
    return parsed;
  };

  const removeCustomTheme = (id: string) => {
    customThemes.value = customThemes.value.filter((t) => t.id !== id);
    if (lightThemeId.value === id && !findThemeEntry(id)) {
      lightThemeId.value = "default";
    }
    if (darkThemeId.value === id && !findThemeEntry(id)) {
      darkThemeId.value = "default";
    }
  };

  const exportActiveThemeJson = (): string =>
    serializeThemeDefinition(activeThemeEntry.value.definition);

  const upsertWebCssSnippet = (input: {
    id?: string;
    name: string;
    css: string;
    enabled?: boolean;
  }): StoredWebCssSnippet => {
    const trimmedName = input.name.trim() || "Untitled snippet";
    const id =
      input.id && input.id.startsWith("web:")
        ? input.id
        : `web:${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const record: StoredWebCssSnippet = {
      id,
      name: trimmedName,
      css: input.css,
    };
    const existingIdx = webCssSnippets.value.findIndex((s) => s.id === id);
    if (existingIdx >= 0) {
      const copy = [...webCssSnippets.value];
      copy[existingIdx] = record;
      webCssSnippets.value = copy;
    } else {
      webCssSnippets.value = [...webCssSnippets.value, record];
    }
    if (typeof input.enabled === "boolean") {
      enabledSnippetIds.value = {
        ...enabledSnippetIds.value,
        [id]: input.enabled,
      };
    } else if (existingIdx < 0) {
      enabledSnippetIds.value = {
        ...enabledSnippetIds.value,
        [id]: true,
      };
    }
    return record;
  };

  const removeWebCssSnippet = (id: string) => {
    webCssSnippets.value = webCssSnippets.value.filter((s) => s.id !== id);
    if (id in enabledSnippetIds.value) {
      const next = { ...enabledSnippetIds.value };
      delete next[id];
      enabledSnippetIds.value = next;
    }
  };

  const setCssSnippetEnabled = (id: string, enabled: boolean) => {
    enabledSnippetIds.value = {
      ...enabledSnippetIds.value,
      [id]: enabled,
    };
  };

  const disableAllCssSnippets = () => {
    const next: Record<string, boolean> = {};
    for (const key of Object.keys(enabledSnippetIds.value)) {
      next[key] = false;
    }
    for (const snippet of allCssSnippets.value) {
      next[snippet.id] = false;
    }
    enabledSnippetIds.value = next;
  };

  const resetThemeAndDisableSnippets = () => {
    lightThemeId.value = "default";
    darkThemeId.value = "default";
    accentOverride.value = null;
    disableAllCssSnippets();
  };

  const refreshDesktopTheming = async () => {
    if (typeof window === "undefined" || !window.electronAPI) {
      return;
    }
    try {
      if (window.electronAPI.isSafeThemeMode) {
        const isSafe = await window.electronAPI.isSafeThemeMode();
        if (isSafe) {
          safeThemeMode.value = true;
        }
      }
    } catch (err) {
      console.warn("Failed to check desktop safe theme mode", err);
    }
    try {
      if (window.electronAPI.listThemes) {
        const snapshot = await window.electronAPI.listThemes();
        desktopThemesFolder.value = snapshot.folderPath;
        desktopThemes.value = snapshot.themes;
        desktopThemeErrors.value = snapshot.errors;
      }
    } catch (err) {
      console.warn("Failed to list desktop themes", err);
    }
    try {
      if (window.electronAPI.listSnippets) {
        const snapshot = await window.electronAPI.listSnippets();
        desktopSnippetsFolder.value = snapshot.folderPath;
        desktopCssSnippets.value = snapshot.snippets;
        desktopSnippetErrors.value = snapshot.errors;
      }
    } catch (err) {
      console.warn("Failed to list desktop snippets", err);
    }
  };

  let desktopUnsubscribers: Array<() => void> = [];
  let desktopInitialized = false;

  const initDesktopTheming = (): (() => void) => {
    if (typeof window === "undefined" || !window.electronAPI) {
      return () => {};
    }
    if (!desktopInitialized) {
      desktopInitialized = true;
      void refreshDesktopTheming();
      if (window.electronAPI.onThemesChanged) {
        desktopUnsubscribers.push(
          window.electronAPI.onThemesChanged((snapshot) => {
            desktopThemesFolder.value = snapshot.folderPath;
            desktopThemes.value = snapshot.themes;
            desktopThemeErrors.value = snapshot.errors;
          }),
        );
      }
      if (window.electronAPI.onSnippetsChanged) {
        desktopUnsubscribers.push(
          window.electronAPI.onSnippetsChanged((snapshot) => {
            desktopSnippetsFolder.value = snapshot.folderPath;
            desktopCssSnippets.value = snapshot.snippets;
            desktopSnippetErrors.value = snapshot.errors;
          }),
        );
      }
    }
    return () => {
      for (const unsub of desktopUnsubscribers) {
        unsub();
      }
      desktopUnsubscribers = [];
      desktopInitialized = false;
    };
  };

  watchEffect(() => {
    const saveSettings = () =>
      localStorage.setItem(
        "settings",
        JSON.stringify({
          version: 2,
          theme: appearanceMode.value,
          appearanceMode: appearanceMode.value,
          lightThemeId: lightThemeId.value,
          darkThemeId: darkThemeId.value,
          accentOverride: accentOverride.value,
          customThemes: customThemes.value,
          cssSnippets: webCssSnippets.value,
          enabledSnippetIds: enabledSnippetIds.value,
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
        }),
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
    patch: Partial<EditorAppearanceEntry>,
  ) => {
    if (target === "defaults") {
      const normalized = normalizeAppearanceEntry(
        patch,
        editorAppearance.value.defaults,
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
    appearanceMode,
    lightThemeId,
    darkThemeId,
    accentOverride,
    customThemes,
    desktopThemes,
    desktopThemesFolder,
    desktopThemeErrors,
    webCssSnippets,
    desktopCssSnippets,
    desktopSnippetsFolder,
    desktopSnippetErrors,
    enabledSnippetIds,
    safeThemeMode,
    preferredVariant,
    themeCatalog,
    availableLightThemes,
    availableDarkThemes,
    activeThemeId,
    activeThemeEntry,
    resolvedTheme,
    viewThemePayload,
    activeThemeCompanionCss,
    allCssSnippets,
    enabledCssSnippets,
    selectLightTheme,
    selectDarkTheme,
    selectThemeForCurrentMode,
    setAccentOverride,
    importCustomTheme,
    removeCustomTheme,
    exportActiveThemeJson,
    upsertWebCssSnippet,
    removeWebCssSnippet,
    setCssSnippetEnabled,
    disableAllCssSnippets,
    resetThemeAndDisableSnippets,
    refreshDesktopTheming,
    initDesktopTheming,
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
