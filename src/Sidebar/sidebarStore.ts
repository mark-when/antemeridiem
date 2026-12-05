import { useAppStore } from "@/App/appStore";
import { useSettingsStore } from "@/Settings/settingsStore";
import { defineStore } from "pinia";
import { computed, ref, watch } from "vue";

export const SIDEBAR_MIN_WIDTH = 256;
export const SIDEBAR_MAX_WIDTH = 500;
export const clampSidebarWidth = (width: number) =>
  Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width));

export const useSidebarStore = defineStore("sidebar", () => {
  const settingsStore = useSettingsStore();
  const appStore = useAppStore();

  watch(
    () => appStore.isMobile,
    (m) => {
      if (m) {
        rightVisible.value = false;
        visible.value = false;
      }
    }
  );

  const visible = computed({
    get() {
      return settingsStore.showSidebar;
    },
    set(v: boolean) {
      settingsStore.showSidebar = v;
    },
  });

  const rightVisible = computed({
    get() {
      return settingsStore.showRightSidebar;
    },
    set(v: boolean) {
      settingsStore.showRightSidebar = v;
    },
  });
  const rightWidth = ref(SIDEBAR_MIN_WIDTH);
  const rightTempResizeDiff = ref(0);
  const rightTempWidth = computed(
    () => rightWidth.value + rightTempResizeDiff.value
  );
  const toggleRight = () => {
    rightVisible.value = !rightVisible.value;
  };
  const width = ref(256);
  const tempResizeDiff = ref(0);
  const tempWidth = computed(() => width.value + tempResizeDiff.value);

  const toggle = () => {
    visible.value = !visible.value;
  };

  return {
    // state
    visible,
    rightVisible,
    width,
    rightWidth,
    tempResizeDiff,
    rightTempResizeDiff,
    tempWidth,
    rightTempWidth,

    // actions
    toggle,
    toggleRight,
    setVisible: (v: boolean) => (visible.value = v),
    setRightVisible: (v: boolean) => (rightVisible.value = v),
  };
});
