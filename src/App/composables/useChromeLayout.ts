import { computed, type StyleValue } from "vue";
import { clampSidebarWidth, useSidebarStore } from "@/Sidebar/sidebarStore";
import { useWindowChrome } from "./useWindowChrome";

const titlebarHeight = "var(--titlebar-height)";
const chromeEdgePadding = "clamp(0px, var(--mw-chrome-edge-padding), 24px)";
// Both the open sidebar (0.5rem inset) and collapsed tab row must clear
// the toggle, including themes with no leading tab padding.
const sharedInset = "min(0.5rem, var(--mw-tab-row-padding-left-collapsed))";
const chromeControlGap = `max(0.25rem + 1px, ${chromeEdgePadding} - ${sharedInset})`;
const chromePanelPadding = "clamp(0px, var(--mw-chrome-panel-padding), 24px)";
const leftSidebarToggleSlotWidth = "2rem";
const toolbarHeight = "var(--toolbar-height)";
const sidebarTransition = "0.3s cubic-bezier(0.25, 1, 0.5, 1)";

export const useChromeLayout = () => {
  const sidebarStore = useSidebarStore();
  const { isFullScreen, isWco, titlebarAreaX } = useWindowChrome();

  const leftReservationInset = computed(() =>
    isFullScreen.value ? "0px" : `${titlebarAreaX.value ?? 0}px`,
  );

  const leftSidebarToggleSlotLeft = computed(() => {
    return `calc(${leftReservationInset.value} + ${chromeEdgePadding})`;
  });

  const leftSidebarToggleReservedWidth = computed(
    () =>
      `calc(${leftReservationInset.value} + ${leftSidebarToggleSlotWidth} + ${chromeControlGap})`,
  );

  const appChromeControlsStyle = computed<StyleValue>(() => ({
    top: isWco.value ? 0 : toolbarHeight,
    height: titlebarHeight,
  }));

  const leftSidebarToggleSlotStyle = computed<StyleValue>(() => ({
    bottom: "0px",
    left: leftSidebarToggleSlotLeft.value,
    top: "0px",
    transition: `left ${sidebarTransition}`,
    width: leftSidebarToggleSlotWidth,
  }));

  const rightSidebarToggleSlotRight = computed(() => {
    return `calc(${chromePanelPadding} + max(0px, 100vw - ${titlebarAreaX.value ?? 0}px - env(titlebar-area-width, 100vw)))`;
  });

  const rightSidebarToggleSlotStyle = computed<StyleValue>(() => ({
    bottom: "0px",
    right: rightSidebarToggleSlotRight.value,
    top: "0px",
    width: leftSidebarToggleSlotWidth,
  }));

  const rightSidebarToggleReservedWidth = computed(
    () =>
      `calc(${rightSidebarToggleSlotRight.value} + ${leftSidebarToggleSlotWidth} + 0.25rem)`,
  );

  const rightSidebarToggleReservationSlotStyle = computed<StyleValue>(() => ({
    width: leftSidebarToggleSlotWidth,
  }));

  const rightSidebarToggleReservationDragStyle = computed<StyleValue>(() => ({
    width: rightSidebarToggleSlotRight.value,
  }));

  const leftSidebarToggleReservationSlotLeft = computed(
    () => chromeEdgePadding,
  );

  const leftSidebarToggleReservationSlotStyle = computed<StyleValue>(() => ({
    left: leftSidebarToggleReservationSlotLeft.value,
    width: leftSidebarToggleSlotWidth,
  }));

  const leftSidebarToggleReservationDragStyle = computed<StyleValue>(() => ({
    width: leftSidebarToggleReservationSlotLeft.value,
  }));

  const drawerStyle = computed<StyleValue>(() => {
    return { height: titlebarHeight, left: leftReservationInset.value };
  });

  const paneLeftReservationStyle = computed<StyleValue>(() => ({
    width: sidebarStore.visible ? "0px" : leftSidebarToggleReservedWidth.value,
  }));

  const paneRightReservationStyle = computed<StyleValue>(() => ({
    transition: `width ${sidebarTransition}`,
    width: sidebarStore.rightVisible
      ? chromeEdgePadding
      : rightSidebarToggleReservedWidth.value,
  }));

  const drawerSidebarSpacerWidth = computed(() => {
    return `calc(${clampSidebarWidth(
      sidebarStore.tempWidth,
    )}px - ${leftSidebarToggleReservedWidth.value})`;
  });

  const rightDrawerSidebarSpacerWidth = computed(() => {
    return `calc(${clampSidebarWidth(
      sidebarStore.rightTempWidth,
    )}px - ${rightSidebarToggleReservedWidth.value})`;
  });

  const rightSidebarTopSpacerStyle = computed<StyleValue>(() => ({
    height: titlebarHeight,
    "padding-left": sidebarStore.visible
      ? chromePanelPadding
      : `calc(${chromePanelPadding} + ${leftReservationInset.value})`,
  }));

  return {
    appChromeControlsStyle,
    drawerStyle,
    drawerSidebarSpacerWidth,
    leftReservationInset,
    leftSidebarToggleReservedWidth,
    leftSidebarToggleReservationDragStyle,
    leftSidebarToggleReservationSlotStyle,
    leftSidebarToggleSlotStyle,
    paneLeftReservationStyle,
    paneRightReservationStyle,
    rightSidebarToggleReservationDragStyle,
    rightSidebarToggleReservationSlotStyle,
    rightSidebarToggleReservedWidth,
    rightSidebarToggleSlotStyle,
    rightSidebarTopSpacerStyle,
    rightDrawerSidebarSpacerWidth,
    titlebarHeight,
  };
};
