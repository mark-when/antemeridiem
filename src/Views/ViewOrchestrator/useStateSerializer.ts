import { computed, toRaw } from "vue";
import type { EventGroup, Timeline } from "@markwhen/parser";
import { useSettingsStore } from "@/Settings/settingsStore";
import { useRoute } from "vue-router";
import { usePage } from "@/Pages/composables/usePage";
import type { ColorMap } from "@/Pages/composables/useColors";
import { storageKey } from "@/Storage/storageKey";

export type EventPath = number[];

export interface AppState {
  key: string;
  isDark?: boolean;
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
  path2?: EventPath
): boolean => {
  return !!path1 && !!path2 && path1.join(",") === path2.join(",");
};

export const useStateSerializer = () => {
  const appSettingsStore = useSettingsStore();
  const { transform, codeMirror, colorMap, eventDetail, markwhen, page } =
    usePage();

  const route = useRoute();
  const appState = computed<AppState>(() => ({
    key: storageKey(page.storage),
    isDark: appSettingsStore.inferredDarkMode,
    hoveringPath: toRaw(codeMirror.hoveringEventPaths.value) || undefined,
    detailPath: toRaw(eventDetail.detailEventPath.value),
    path: route.path,
    colorMap: colorMap.value,
  }));

  const markwhenState = computed<MarkwhenState>(() => ({
    rawText: codeMirror.currentText(),
    parsed: toRaw(markwhen.markwhen.value),
    transformed: toRaw(transform.transformedEvents.value),
  }));
  return { appState, markwhenState };
};
