<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useThrottleFn } from "@vueuse/shared";
import { useSettingsStore } from "@/Settings/settingsStore";

const props = defineProps<{ innerDivClasses?: string }>()

const settingsStore = useSettingsStore()

const container = ref<HTMLDivElement>();
const bottomShadow = ref(false);
const topShadow = ref(false);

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
  return c.clientHeight + c.scrollTop < c.scrollHeight;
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
  <div class="relative">
    <div
      class="absolute top-0 w-full z-10"
      style="
        clip-path: polygon(
          0 0,
          100% 0,
          calc(100% - 0.15rem) 100%,
          0.15rem 100%
        );
      "
      :style="{
        background: `linear-gradient(
    to top,
    rgba(255, 255, 255, 0) 50%,
    rgba(0, 0, 0, ${settingsStore.inferredDarkMode ? 0.2 : 0.04})
  )`,
        height: topShadow ? '0.35rem' : 0,
        transition: `height 0.15s ease-in-out`,
      }"
    ></div>
    <div
      class="absolute bottom-0 w-full"
      :style="{
        height: bottomShadow ? `0.35rem` : 0,
        background: `linear-gradient(
    to bottom,
    rgba(255, 255, 255, 0) 50%,
    rgba(0, 0, 0, ${settingsStore.inferredDarkMode ? 0.2 : 0.04})
  )`,
        transition: 'height 0.15s ease-in-out',
      }"
    ></div>
    <div
      class="h-full"
      :class="innerDivClasses"
      style="overflow: auto"
      @scroll.passive="scroll"
      ref="container"
    >
      <slot></slot>
    </div>
  </div>
</template>

<style scoped></style>
