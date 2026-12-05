<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useThrottleFn } from "@vueuse/shared";
import { useSettingsStore } from "@/Settings/settingsStore";

const props = defineProps<{ innerDivClasses?: string }>();

const container = ref<HTMLDivElement>();
const bottomShadow = ref(false);
const topShadow = ref(false);
const appStore = useSettingsStore();

const scroll = useThrottleFn(
  () => {
    bottomShadow.value = shouldShowBottomShadow();
    topShadow.value = shouldShowTopShadow();
  },
  100,
  true,
  true
);

const shouldShowBottomShadow = () => {
  const c = container.value;
  if (!c) {
    return false;
  }
  return c.clientHeight + c.scrollTop < c.scrollHeight - 1;
};

const shouldShowTopShadow = () => {
  const c = container.value;
  if (!c) {
    return false;
  }
  return c.scrollTop > 0;
};

onMounted(() => {
  bottomShadow.value = shouldShowBottomShadow();
  topShadow.value = shouldShowTopShadow();
});
</script>

<template>
  <div
    class="relative noScrollBar"
    style="overflow-y: scroll; overflow-x: auto"
    ref="container"
    @scroll.passive="scroll"
  >
    <div class="sticky top-0 w-full">
      <div
        class="absolute top-0 w-full"
        style="
          clip-path: polygon(0 0, 100% 0, calc(100% - 1rem) 100%, 1rem 100%);
          z-index: 2;
        "
        :style="{
          background: `linear-gradient(
    to top,
    rgba(255, 255, 255, 0) 50%,
    rgba(0, 0, 0, ${appStore.inferredDarkMode ? 0.22 : 0.04})
  )`,
          height: topShadow ? '0.5rem' : 0,
          transition: `height 0.15s ease-in-out`,
        }"
      ></div>
    </div>
    <div :class="innerDivClasses">
      <slot></slot>
    </div>
    <div class="sticky bottom-0 w-full">
      <div
        class="absolute w-full bottom-0"
        style="
          clip-path: polygon(0 100%, 100% 100%, calc(100% - 1rem) 0, 1rem 0);
        "
        :style="{
          height: bottomShadow ? `0.5rem` : 0,
          background: `linear-gradient(
    to bottom,
    rgba(255, 255, 255, 0) 50%,
    rgba(0, 0, 0, ${appStore.inferredDarkMode ? 0.22 : 0.04})
  )`,
          transition: 'height 0.15s ease-in-out',
          zIndex: 2,
        }"
      ></div>
    </div>
  </div>
</template>

<style scoped></style>
