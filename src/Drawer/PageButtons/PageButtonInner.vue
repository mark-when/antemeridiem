<script setup lang="ts">
import { ref, computed, watch, type StyleValue, type CSSProperties } from "vue";
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import { usePageButtonMove } from "./composables/usePageButtonMove";
import { usePageStore } from "@/Pages/pageStore";
import Spinner from "@/utilities/Spinner.vue";
import { useWindowChrome } from "@/App/composables/useWindowChrome";
import { useSettingsStore } from "@/Settings/settingsStore";

const props = defineProps<{
  translate?: number;
  id: number;
  hasError: boolean;
  paneId?: number;
  isActive: boolean;
}>();

const emit = defineEmits<{
  (event: "doneMoving" | "close" | "click"): void;
  (event: "moving", translateX: number): void;
}>();

const { canHover } = useIsTouchscreen();
const pageStore = usePageStore();
const settingsStore = useSettingsStore();

const shadowed = computed(() => {
  return !!translateX.value;
});
const hovering = ref(false);
const button = ref<HTMLButtonElement>();
const { moveListener, translateX } = usePageButtonMove(button, () =>
  emit("doneMoving"),
);
const computedStyle = computed<StyleValue>(() => {
  const styleObj: CSSProperties = {};
  if (translateX.value !== 0) {
    styleObj.transform = `translateX(${translateX.value}px)`;
    styleObj.zIndex = 20;
    return styleObj;
  }
  const givenTranslation = props.translate;
  if (givenTranslation) {
    styleObj.transform = `translateX(${givenTranslation}px)`;
    styleObj.transition = "transform cubic-bezier(0.4, 0, 0.2, 1) 150ms";
    return styleObj;
  }
  return {
    ...styleObj,
    transform: `translateX(0px)`,
    transition: "transform cubic-bezier(0.4, 0, 0.2, 1) 150ms",
  };
});

watch(translateX, (val) => {
  emit("moving", val || 0);
});

const mouseOver = () => {
  hovering.value = true;
};

const mouseLeave = () => {
  hovering.value = false;
};

const events = computed(() => {
  const e = { mousedown: moveListener, touchdown: moveListener } as any;
  if (canHover.value) {
    e["mouseover"] = mouseOver;
    e["mouseleave"] = mouseLeave;
  }
  return e;
});
const close = () => pageStore.closePage(props.id, { paneId: props.paneId });
const isActivePane = computed(() => {
  const activePaneId = pageStore.activePaneId;
  return activePaneId === props.paneId;
});
const click = () => {
  if (typeof props.paneId !== "undefined") {
    pageStore.setActivePage(props.id, props.paneId);
  } else {
    pageStore.setActivePage(props.id);
  }
  emit("click");
};
const displayState = ref("saved");

let savingTimer = null;
watch(
  () => pageStore.pageStates[props.id]?.storage.saveState,
  // @ts-ignore
  (
    state: "saving" | "error" | "saved" | "dirty" | "loading",
    prevState: "saving" | "error" | "saved" | "dirty" | "loading",
  ) => {
    if (
      settingsStore.autosave &&
      pageStore.pageStates[props.id]?.page.storage.type === "collab"
    ) {
      return;
    }
    if (state === "saving") {
      displayState.value = "saving";
      savingTimer = setTimeout(() => {
        // @ts-ignore
        displayState.value = pageStore.pageStates[props.id]?.storage.saveState;
      }, 200);
    } else if (prevState === "dirty" && state === "saved") {
      // Show saving even though we were too fast to actually show it
      displayState.value = "saving";
      savingTimer = setTimeout(() => {
        // @ts-ignore
        displayState.value = pageStore.pageStates[props.id]?.storage.saveState;
      }, 200);
    } else {
      displayState.value = state;
    }
  },
);

const pseudoElementsDisplay = computed(() =>
  props.isActive ? "block" : "none",
);
const borderColor = computed(() => {
  return settingsStore.inferredDarkMode ? "#3f3f46" : "#d4d4d8";
});
const bgColor = computed(() => {
  return settingsStore.inferredDarkMode ? "#27272a" : "white";
});
const leftClipPath = computed(() => {
  return "inset(50% -50% -50% 50%)";
});
const rightClipPath = computed(() => {
  return "inset(50% 50% -50% -50%)";
});
const leftTop = computed(() => {
  return "unset";
});
const leftBottom = computed(() => {
  return "-0.05rem";
});
const rightBottom = computed(() => {
  return "-0.05rem";
});
const rightTop = computed(() => {
  return "unset";
});
</script>

<template>
  <button
    :id="'pageButton' + id"
    class="flex items-center justify-center relative cursor-default text-sm gap-2 pageButton w-52 px-1 min-w-2 rounded-[0.4375rem] "
    :class="isActive ? 'dark:bg-zinc-800 bg-white shadow-xs' : 'inherit'"
    :style="computedStyle"
    ref="button"
    @click="click"
    @click.middle="close"
  >
    <div
      class="bottom-[-2px] h-[3px] w-full absolute dark:bg-zinc-800 bg-white"
      v-show="isActive"
    ></div>
    <div
      class="mb-[5px] mt-px flex min-w-0 items-center relative gap-1 rounded-[0.375rem] pl-1.5 pr-1 grow py-[0.2rem]"
      style="text-overflow: ellipsis; white-space: pre; overflow: hidden"
      v-on="events"
      :class="{
        'dark:bg-orange-900 bg-orange-200': hasError && isActive,
        'dark:bg-orange-950 bg-orange-50': hasError && !isActive,
        'text-zinc-700 dark:text-zinc-200 dark:border-zinc-700 border-zinc-300':
          isActive && isActivePane,
        'text-zinc-400 dark:text-zinc-400': isActive && !isActivePane,
        'bg-white dark:bg-zinc-800': isActive && !hasError,
        'dark:bg-zinc-950 bg-zinc-200 dark:hover:bg-zinc-800 hover:bg-white':
          !isActive && !hasError,
        'text-zinc-500 dark:text-zinc-400 border-transparent dark:hover:border-zinc-700 hover:border-inherit':
          !isActive,
      }"
    >
      <div
        class="h-4 w-4 flex shrink-0 items-center justify-center mr-0.5"
        :class="
          displayState === 'dirty' ? 'text-zinc-300 dark:text-zinc-500' : ''
        "
      >
        <Spinner class="h-3 w-3" v-if="displayState === 'saving'"></Spinner>
        <slot name="icon" v-else></slot>
      </div>
      <div
        class="min-w-0 shrink flex gap-1 items-center rounded-full"
        style="text-overflow: ellipsis; white-space: pre; overflow: hidden"
      >
        <svg
          v-if="!settingsStore.autosave && displayState === 'dirty'"
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-3 w-3 text-zinc-300 dark:text-zinc-500 shrink-0"
        >
          <path d="M12 6v12" />
          <path d="M17.196 9 6.804 15" />
          <path d="m6.804 9 10.392 6" />
        </svg>
        <slot></slot>
      </div>
      <div
        class="absolute right-0 top-1/2 z-10 flex -translate-y-1/2 items-center shrink-0 mr-0.5 bg-white dark:bg-zinc-800 px-1"
        v-if="hovering || (isActive && isActivePane)"
      >
        <button
          class="hover:bg-zinc-200 dark:hover:bg-zinc-600 text-zinc-500 dark:text-zinc-400 rounded-sm active:text-zinc-800 dark:active:text-zinc-200"
          @click.stop="close"
        >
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
            class="h-4 w-4"
            style="rotate: 45deg"
          >
            <path d="M5 12h14" />
            <path d="M12 5v14" />
          </svg>
        </button>
      </div>
    </div>
  </button>
</template>

<style scoped>
/* .pageButton {
  border-radius: 0.3875rem;
} */
.pageButton::before {
  content: "";
  position: absolute;
  width: 1.125rem;
  height: 1.125rem;
  background: transparent;
  left: -1.125rem;
  top: v-bind(leftTop);
  bottom: v-bind(leftBottom);
  border-radius: 100%;
  box-shadow:
    inset 0 0 0 1px transparent,
    0 0 0 calc(0.375rem * 4) v-bind(bgColor);
  clip-path: v-bind(leftClipPath);
  display: v-bind(pseudoElementsDisplay);
}
.pageButton::after {
  content: "";
  position: absolute;
  width: 1.125rem;
  height: 1.125rem;
  background: transparent;
  right: -1.125rem;
  z-index: -1;
  bottom: v-bind(rightBottom);
  top: v-bind(rightTop);
  border-radius: 100%;
  box-shadow:
    inset 0 0 0 1px transparent,
    0 0 0 calc(0.375rem * 4) v-bind(bgColor);
  clip-path: v-bind(rightClipPath);
  display: v-bind(pseudoElementsDisplay);
}
</style>
