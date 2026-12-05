<script setup lang="ts">
import {
  computed,
  onMounted,
  ref,
  toRaw,
  watch,
  inject,
  onUnmounted,
  watchEffect,
  nextTick,
} from "vue";
import { usePage } from "@/Pages/composables/usePage";
import { useStateSerializer } from "./ViewOrchestrator/useStateSerializer";
import { usePageStore } from "@/Pages/pageStore";
import { isEvent } from "@markwhen/parser";
import { toDateRange } from "@markwhen/parser";
import Picker from "./Picker.vue";
import Spinner from "@/utilities/Spinner.vue";
import { paneKey } from "@/Pages/composables/pageKey";
import { useGlobalHoverStore } from "@/Hover/globalHoverStore";
import { storageKey } from "@/Storage/storageKey";
import { useSettingsStore } from "@/Settings/settingsStore";
import { useShortcutDispatcher } from "@/shortcuts/shortcuts";

const {
  visualizations,
  page,
  eventDetail,
  codeMirror,
  newEvent,
  eventFinder,
  eventMap,
  panels,
  isActive,
} = usePage();
const globalHover = useGlobalHoverStore();
const pageStore = usePageStore();
const pane = inject(paneKey);
const { appState, markwhenState } = useStateSerializer();
const storageKeyRef = computed(() => storageKey(page.storage));
const settings = useSettingsStore();
const shortcuts = useShortcutDispatcher();

const url = computed(() => visualizations.selectedViewUrl.value);
const frame = ref<HTMLIFrameElement>();
const shouldPost = computed(
  () => isActive.value || panels.visualizationPanelState.value.visible
);
watch(
  () => settings.theme,
  () => {
    postAppState();
    postMarkwhenState();
  }
);
watch(isActive, (is) => {
  if (is) {
    nextTick(() => {
      postAppState();
      postMarkwhenState();
    });
  }
});
const visualizationsVisible = computed(
  () => panels.visualizationPanelState.value.visible
);
watch(visualizationsVisible, (vv) => {
  if (vv) {
    nextTick(() => {
      postAppState();
      postMarkwhenState();
    });
  }
});
let interval: number;
function checkActiveElement() {
  if (!panels.visualizationPanelState.value.visible) {
    return;
  }
  const pid = pane?.value?.paneId;
  if (typeof pid === "number") {
    if (document.activeElement === frame.value) {
      pageStore.setActivePane(pid);
    }
  }
}

onMounted(() => {
  visualizations.addFrame(frame.value);
  // @ts-ignore
  interval = setInterval(checkActiveElement, 100);
});
onUnmounted(() => {
  visualizations.removeFrame(frame.value);
  clearInterval(interval);
});

const postAppState = () => {
  visualizations.lpc.postRequest("appState", toRaw(appState.value));
};

const postMarkwhenState = () => {
  visualizations.lpc.postRequest("markwhenState", toRaw(markwhenState.value));
};

watch(visualizations.trigger, () => {
  postAppState();
  postMarkwhenState();
});

watch(shouldPost, (a) => {
  if (a) {
    nextTick(() => {
      postAppState();
      postMarkwhenState();
    });
  }
});

watchEffect(() => {
  if (shouldPost.value) {
    postAppState();
    postMarkwhenState();
  }
});

onMounted(() => {
  nextTick(() => {
    postAppState();
    postMarkwhenState();
  });
});

visualizations.listeners.value = {
  markwhenState: () => {
    postMarkwhenState();
  },
  appState: () => {
    postAppState();
  },
  setDetailPath: (path: number[]) => {
    if (path) {
      eventDetail.setDetailEventPath(path);
    } else {
      eventDetail.clearDetailEventPath();
    }
  },
  setHoveringPath: (path: number[]) => {
    const key = storageKeyRef.value;
    if (!key) {
      return;
    }
    if (path) {
      globalHover.setHover(key, path);
    } else {
      globalHover.clearHover();
    }
  },
  showInEditor: (path: number[]) => {
    codeMirror.showInEditor(path);
  },
  newEvent({ dateRangeIso, immediate, granularity }) {
    if (immediate) {
      codeMirror.createEventFromRange(
        toDateRange(dateRangeIso),
        granularity
          ? granularity === "instant"
            ? "minute"
            : granularity === "week"
              ? "day"
              : granularity
          : "day"
      );
    } else {
      newEvent.prompt({
        range: dateRangeIso,
      });
    }
  },
  editEventDateRange({ path, range, scale, preferredInterpolationFormat }) {
    const foundEvent = eventFinder(path).value;
    if (!foundEvent || !isEvent(foundEvent)) {
      return;
    }
    codeMirror.editEventDateRange(
      foundEvent,
      toDateRange(range),
      scale,
      preferredInterpolationFormat
    );
  },
  keystroke({ combo }) {
    shortcuts.handleCombo(combo);
  },
};

const select = (url: string) => {
  visualizations.selectedViewUrl.value = url;
  visualizations.showingVisualizationsPicker.value = false;
};

const loaded = ref(false);
const onLoaded = () => {
  loaded.value = true;
  nextTick(() => {
    postAppState();
    postMarkwhenState();
  });
};
</script>

<template>
  <div class="w-full h-full flex flex-col dark:bg-zinc-800">
    <Picker
      @select="select"
      v-show="visualizations.showingVisualizationsPicker.value"
    >
    </Picker>
    <iframe
      ref="frame"
      class="w-full h-full dark:border-zinc-700 border-zinc-200"
      v-show="loaded && !visualizations.showingVisualizationsPicker.value"
      allow="web-share; clipboard-read; clipboard-write;"
      :src="url"
      :id="`view_${page.id}_${url}`"
      @load="onLoaded"
    ></iframe>
    <div
      class="flex items-center justify-center h-full w-full"
      v-show="!loaded"
    >
      <Spinner class="h-6 w-6"></Spinner>
    </div>
  </div>
</template>

<style scoped></style>
