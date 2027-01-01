<script setup lang="ts">
import { ref, computed, watch, type StyleValue, type CSSProperties } from "vue";
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import { usePageButtonMove } from "./composables/usePageButtonMove";
import { usePageStore } from "@/Pages/pageStore";
import Spinner from "@/utilities/Spinner.vue";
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
</script>

<template>
  <button
    :id="'pageButton' + id"
    data-mw-tab
    :data-mw-active="isActive ? 'true' : 'false'"
    :data-mw-active-pane="isActivePane ? 'true' : 'false'"
    :data-mw-dirty="displayState === 'dirty' ? 'true' : 'false'"
    class="group flex items-center justify-center relative cursor-default text-sm pageButton w-[clamp(5rem,var(--mw-tab-width),32rem)] min-w-2 rounded-[var(--mw-tab-radius)] mb-[4px] border transition-colors"
    :class="{
      'bg-mw-warning-bg text-mw-warning border-mw-border':
        hasError && isActive,
      'bg-mw-warning-bg/60 text-mw-warning border-transparent':
        hasError && !isActive,
      'bg-mw-tab-active border-mw-border-subtle shadow-xs':
        isActive && !hasError,
      'text-mw-text': isActive && isActivePane && !hasError,
      'text-mw-text-muted': (!isActive || !isActivePane) && !hasError,
      'bg-mw-tab border-transparent hover:bg-mw-tab-active hover:border-mw-border-subtle':
        !isActive && !hasError,
    }"
    :style="computedStyle"
    ref="button"
    @click="click"
    @click.middle="close"
  >
    <div
      data-mw-tab-content
      class="flex min-w-0 items-center relative gap-1 rounded-[0.375rem] pl-2 pr-1.5 grow py-(--tab-padding)"
      style="text-overflow: ellipsis; white-space: pre; overflow: hidden"
      v-on="events"
    >
      <div
        class="h-4 w-4 flex shrink-0 items-center justify-center mr-0.5"
        :class="
          displayState === 'dirty' ? 'text-mw-text-muted' : ''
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
          class="h-3 w-3 text-mw-text-muted shrink-0"
        >
          <path d="M12 6v12" />
          <path d="M17.196 9 6.804 15" />
          <path d="m6.804 9 10.392 6" />
        </svg>
        <slot></slot>
      </div>
      <div
        class="absolute right-0 top-1/2 z-10 flex -translate-y-1/2 items-center shrink-0 mr-0.5 px-1"
        :class="hasError ? 'bg-mw-warning-bg' : 'bg-mw-tab-active'"
        v-if="hovering || (isActive && isActivePane)"
      >
        <button
          class="hover:bg-mw-hover text-mw-text-muted rounded-sm active:text-mw-text"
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
