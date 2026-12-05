<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import type { PanelName } from "./panelStore";
import { usePanelMove } from "./composables/usePanelMove";
import { usePage } from "@/Pages/composables/usePage";
import CommandBarButton from "@/Editor/CommandBar/CommandBarButton.vue";
import PanelTitle from "./PanelTitle.vue";
import { productUi } from "@/ProductPackages/productComposition";

const props = defineProps<{
  name: PanelName;
  width?: number | string;
}>();
const panel = ref();

const { panels } = usePage();
const { translateX } = usePanelMove(panel, () => panels.doneMoving());

const panelState = computed(() => {
  const index = panels.panels.value.findIndex(
    ({ name }) => props.name === name,
  );
  return {
    index,
    ...panels.panels.value[index],
  };
});

const close = () => panels.setVisibility(props.name, !panelState.value.visible);

const computedStyle = computed(() => {
  if (translateX.value !== 0) {
    return { transform: `translateX(${translateX.value}px)`, zIndex: 20 };
  }
  const givenTranslation = panelState.value.translation;
  if (givenTranslation) {
    return {
      transform: `translateX(${givenTranslation}px)`,
      transition: `transform cubic-bezier(0.4, 0, 0.2, 1) 150ms`,
    };
  } else if (panels.isMoving.value) {
    return {
      transition: `transform cubic-bezier(0.4, 0, 0.2, 1) 150ms`,
    };
  }
  return { transform: `translateX(0px)` };
});

watch(translateX, (val) => {
  val && panels.moving(props.name, val);
});

onMounted(() => {
  panels.setPanelElement(props.name, panel.value);
});

const visiblePanels = computed(() =>
  panels.panels.value.filter((p) => p.visible),
);
const onlyPanel = computed(() => visiblePanels.value.length === 1);

const width = computed(() => {
  if (onlyPanel.value) {
    return "auto";
  }
  if (props.width) {
    if (typeof props.width === "string") {
      return props.width;
    }
    return `${props.width}px`;
  }
  if (panelState.value.width) {
    return `${panelState.value.width}px`;
  }

  return "auto";
});

const page = usePage();

const split = () => page.split();
</script>

<template>
  <div
    ref="panel"
    class="flex h-full overflow-y-auto shrink-0 flex-row z-10 relative"
    :class="{
      'shadow-2xl': !!translateX,
      grow: width === 'auto',
    }"
    :style="{
      '-webkit-transform': `translate3d(0, 0, 0)`,
      overflow: 'visible',
      order: panelState.index + 1,
      ...computedStyle,
      maxWidth: '100%',
    }"
  >
    <div
      class="flex flex-col @container bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-200"
      :style="`width: ${width === 'auto' ? '100%' : width}`"
    >
      <div class="w-full flex flex-row dark:text-zinc-400 text-zinc-500 px-2">
        <div
          class="overflow-scroll flex flex-row noScrollBar transition grow py-1 h-8"
        >
          <div class="flex-1">
            <div
              class="flex"
              v-show="page.isActive.value && page.isActivePane.value"
            >
              <slot name="left"></slot>
            </div>
          </div>
          <component :is="productUi.documentTitle || PanelTitle" />
          <div class="flex-1">
            <div
              class="flex justify-end items-center"
              v-show="page.isActive.value && page.isActivePane.value"
            >
              <slot name="right" :props="panelState"></slot>
              <UTooltip arrow text="Split pane" class="hidden md:flex">
                <command-bar-button aria-label="Split pane" @click="split">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="h-3.5 w-3.5"
                  >
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="M12 3v18" />
                  </svg> </command-bar-button
              ></UTooltip>
            </div>
          </div>
        </div>
      </div>
      <slot></slot>
    </div>
  </div>
</template>

<style scoped></style>
