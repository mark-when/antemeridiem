import { computed, toRaw } from "vue";
import type { EventGroup, Timeline } from "@markwhen/parser";
import { useSettingsStore } from "@/Settings/settingsStore";
import { useRoute } from "vue-router";
import { usePage } from "@/Pages/composables/usePage";
import type { ColorMap } from "@/Pages/composables/useColors";
import { storageKey } from "@/Storage/storageKey";
import type { ViewThemePayload } from "@/Theme/tokens";
import type {
  DocumentState,
  EventPath,
  InteractionState,
} from "./viewProtocolV2";

export type { DocumentState, EventPath, InteractionState, ViewThemePayload };

export interface AppState {
  key: string;
  path?: string;
  isDark?: boolean;
  theme?: ViewThemePayload;
  hoveringPath?: EventPath;
  detailPath?: EventPath;
  colorMap: ColorMap;
}

export interface MarkwhenState {
  rawText?: string;
  parsed: Timeline;
  transformed?: EventGroup;
}

export const equivalentPaths = (
  path1?: EventPath,
  path2?: EventPath,
): boolean => {
  return !!path1 && !!path2 && path1.join(",") === path2.join(",");
};

export const useStateSerializer = () => {
  const appSettingsStore = useSettingsStore();
  const { transform, codeMirror, colorMap, eventDetail, markwhen, page } =
    usePage();

  const route = useRoute();

  const themeState = computed<ViewThemePayload>(
    () => appSettingsStore.viewThemePayload,
  );

  const documentState = computed<DocumentState>(() => ({
    key: storageKey(page.storage),
    path: route.path,
    rawText: codeMirror.currentText(),
    parsed: toRaw(markwhen.markwhen.value),
    transformed: toRaw(transform.transformedEvents.value),
    colorMap: toRaw(colorMap.value),
  }));

  const interactionState = computed<InteractionState>(() => ({
    hoveringPath: toRaw(codeMirror.hoveringEventPaths.value) || undefined,
    detailPath: toRaw(eventDetail.detailEventPath.value),
  }));

  const appState = computed<AppState>(() => ({
    key: storageKey(page.storage),
    path: route.path,
    isDark: appSettingsStore.inferredDarkMode,
    theme: themeState.value,
    hoveringPath: interactionState.value.hoveringPath,
    detailPath: interactionState.value.detailPath,
    colorMap: toRaw(colorMap.value),
  }));

  const markwhenState = computed<MarkwhenState>(() => ({
    rawText: codeMirror.currentText(),
    parsed: toRaw(markwhen.markwhen.value),
    transformed: toRaw(transform.transformedEvents.value),
  }));

  return {
    appState,
    markwhenState,
    themeState,
    documentState,
    interactionState,
  };
};
