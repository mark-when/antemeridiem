import { useMediaQuery } from "@vueuse/core";
import { computed, onMounted, ref, type Ref } from "vue";

type NavigatorWindowControlsOverlay = {
  getTitlebarAreaRect(): DOMRect;
  visible: boolean;
  ongeometrychange: Function;
};

let isStandaloneQuery: Ref<boolean> | undefined;
let wcoMediaQuery: Ref<boolean> | undefined;
const navigatorOverlayControls = ref<NavigatorWindowControlsOverlay>();
const overlayRect = ref<DOMRect>();
const isFullScreen = ref(false);
let initialized = false;

const isStandalone = computed(() => isStandaloneQuery?.value ?? false);
const isWco = computed(() => {
  if (wcoMediaQuery?.value) {
    return true;
  }
  return (
    !!navigatorOverlayControls.value && navigatorOverlayControls.value.visible
  );
});

const titlebarAreaX = computed(
  () => navigatorOverlayControls.value?.getTitlebarAreaRect().x,
);

const updateOverlayRect = () => {
  overlayRect.value = navigatorOverlayControls.value?.getTitlebarAreaRect();
};

export const useWindowChrome = () => {
  if (!isStandaloneQuery) {
    isStandaloneQuery = useMediaQuery("(display-mode: standalone)");
  }
  if (!wcoMediaQuery) {
    wcoMediaQuery = useMediaQuery("(display-mode: window-controls-overlay)");
  }

  onMounted(() => {
    if (initialized) {
      return;
    }
    initialized = true;

    // @ts-ignore
    navigatorOverlayControls.value = window.navigator?.windowControlsOverlay;
    if (navigatorOverlayControls.value) {
      updateOverlayRect();
      navigatorOverlayControls.value.ongeometrychange = updateOverlayRect;
    }
    void window.electronAPI?.getIsFullScreen?.().then((value) => {
      isFullScreen.value = value;
    });
    window.electronAPI?.onFullScreenChange?.((value) => {
      isFullScreen.value = value;
      updateOverlayRect();
    });
  });

  return {
    isFullScreen,
    isWco,
    isStandalone,
    navigatorOverlayControls,
    overlayRect,
    titlebarAreaX,
  };
};
