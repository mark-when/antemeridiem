<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useAppStore } from "./appStore";
import Sidebar from "../Sidebar/Sidebar.vue";
import RightSidebar from "../RightSidebar/RightSidebar.vue";
import { useSettingsStore } from "@/Settings/settingsStore";
// import ContextMenu from "@/ContextMenu/ContextMenu.vue";
import { productUi } from "@/ProductPackages/productComposition";
import AppDialogsVue from "@/AppDialogs/AppDialogs.vue";
import { useRouteWatcherStore } from "@/router/useRouteWatcherStore";
import { useAppHead } from "./composables/useAppHead";
import { useWindowChrome } from "./composables/useWindowChrome";
import { useResizeObserver } from "@vueuse/core";
import Toolbar from "@/Toolbar/Toolbar.vue";
import { useFeatureFlagsStore } from "@/FeatureFlags/featureFlagsStore";
import Panes from "@/Pages/Panes.vue";
import { useShortcutDispatcher } from "@/shortcuts/shortcuts";
import { isElectron } from "@/App/composables/isElectron";
import SidebarButtons from "./SidebarButtons.vue";
import { hostedServicesEnabled } from "@/ProductPackages/productProfile";
import { applyCssSnippetsToDocument, applyThemeToDocument } from "@/Theme";

const appSettingsStore = useSettingsStore();
const appStore = useAppStore();
const featureFlags = useFeatureFlagsStore();
const shortcuts = useShortcutDispatcher();

let disposeDesktopTheming: (() => void) | null = null;

const vp = ref<{ width: number; height: number; vh: number }>();
onMounted(() => {
  document.documentElement.classList.toggle("electron", isElectron());
  void appSettingsStore.updateCommunityCommands();
  disposeDesktopTheming = appSettingsStore.initDesktopTheming();
  const setVh = () => {
    vp.value = window.visualViewport
      ? { ...window.visualViewport, vh: window.visualViewport.height * 0.01 }
      : {
          height: window.innerHeight,
          width: window.innerWidth,
          vh: window.innerHeight * 0.01,
        };
    // Then we set the value in the --vh custom property to the root of the document
    document.documentElement.style.setProperty("--vh", `${vp.value.vh}px`);
    const stt = () => document.documentElement.scrollTo({ top: 0 });
    setTimeout(stt, 50);
    stt();
  };
  window.visualViewport?.addEventListener("resize", () => {
    setVh();
  });
  setVh();

  shortcuts.start();
});

let interval: number;
onMounted(async () => {
  if (!hostedServicesEnabled) return;
  await featureFlags.fetchFlags();

  // @ts-ignore
  interval = setInterval(() => {
    if (featureFlags.shouldRefresh(import.meta.env.DEV ? 1 : 5)) {
      featureFlags.fetchFlags();
    }
  }, 60000);
});

onUnmounted(() => {
  clearInterval(interval);
  shortcuts.stop();
  disposeDesktopTheming?.();
  disposeDesktopTheming = null;
});

watch(vp, (val, prevVal) => {
  if (!prevVal) {
    return;
  }
  if (val && val.vh < prevVal.vh && val.width === prevVal.width) {
    document.documentElement.style.setProperty(
      "--safeBottomPaddingOverride",
      `0`,
    );
  } else {
    document.documentElement.style.removeProperty(
      "--safeBottomPaddingOverride",
    );
  }
});

useAppHead();
useRouteWatcherStore();

const app = ref();
useResizeObserver(app, (entries) => {
  const width = entries[0]?.target.clientWidth;
  const height = entries[0]?.target.clientHeight;
  if (width && height) {
    appStore.windowDimensions = {
      width,
      height,
    };
  }
});

const globalClass = computed(
  () =>
    `${appSettingsStore.inferredDarkMode ? "dark" : "light"} ${
      appStore.globalClass
    }`,
);

let prevGlobalClasses: string[] = [];
watch(
  globalClass,
  (cls) => {
    if (prevGlobalClasses.length) {
      document.documentElement.classList.remove(...prevGlobalClasses);
    }
    const next = cls.split(/\s+/).filter(Boolean);
    if (next.length) {
      document.documentElement.classList.add(...next);
    }
    prevGlobalClasses = next;
  },
  { immediate: true },
);

watch(
  () => appSettingsStore.resolvedTheme,
  (resolved) => {
    applyThemeToDocument(resolved, document.documentElement);
    document.documentElement.style.backgroundColor =
      "var(--mw-bg-secondary, var(--mw-bg-primary))";
    void window.electronAPI
      ?.setNativeTheme?.(resolved.isDark ? "dark" : "light")
      .catch(() => {});
  },
  { immediate: true },
);

watch(
  [
    () => appSettingsStore.allCssSnippets,
    () => appSettingsStore.activeThemeCompanionCss,
    () => appSettingsStore.safeThemeMode,
  ],
  ([snippets, companionCss, safeMode]) => {
    applyCssSnippetsToDocument(snippets, {
      targetDocument: document,
      companionCss,
      safeMode,
    });
  },
  { immediate: true, deep: true },
);

const { isStandalone } = useWindowChrome();

// This is to stop being able to zoom in on the whole page
const wheel = (e: WheelEvent) => {
  if (isStandalone.value) {
    e.preventDefault();
  }
};
</script>

<template>
  <div
    ref="app"
    :class="globalClass"
    class="app safeBottomPadding"
    style="
      print-color-adjust: exact;
      padding-left: env(safe-area-inset-left);
      padding-right: env(safe-area-inset-right);
    "
    :style="`height: 100%;
      width: 100%;
      display: flex;`"
    @wheel.ctrl="wheel"
  >
    <div
      class="flex flex-col h-full !bg-vscode-editor-background bg-mw-secondary text-mw-text relative w-full"
    >
      <SidebarButtons />
      <Toolbar></Toolbar>
      <div class="flex flex-row min-h-0 w-full grow">
        <Sidebar />
        <div class="flex flex-col h-full min-w-0 grow">
          <Panes></Panes>
        </div>
        <RightSidebar></RightSidebar>
      </div>
      <component
        :is="productUi.applicationServices"
        v-if="productUi.applicationServices"
      />
      <AppDialogsVue></AppDialogsVue>
    </div>
  </div>
</template>
<style scoped></style>
