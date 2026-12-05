<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from "vue";
import { useAppStore } from "@/App/appStore";
import { usePageStore } from "@/Pages/pageStore";
import { clampSidebarWidth, useSidebarStore } from "../Sidebar/sidebarStore";
import RightSidebarResizeBar from "./RightSidebarResizeBar.vue";
import { useGlobalEventDetailStore } from "@/EventDetail/globalEventDetailStore";
import { storeToRefs } from "pinia";
import "v-calendar/style.css";
import { useSettingsStore } from "@/Settings/settingsStore";
import { useResizeObserver } from "@vueuse/core";
import EventDetailPaneTop from "@/EventDetail/EventDetailPaneTop.vue";
import EventMarkdown from "@/Markwhen/EventMarkdown.vue";
import EventDetailWhen from "@/EventDetail/EventDetailWhen.vue";
import PropertiesTable from "@/EventDetail/PropertiesTable.vue";
import { productUi } from "@/ProductPackages/productComposition";
import { useEventRefsExternal } from "@/Markwhen/composables/useEventRefs";
import { dateRangeToString } from "@/Markwhen/utilities/dateRangeToString2";
import { toInnerHtml } from "@/utilities/html";
import RightSidebarTopBar, {
  type RightSidebarView,
} from "./RightSidebarTopBar.vue";
import {
  isEvent,
  EventGroup,
  toDateRange,
  COMPLETION_REGEX,
  type DateRange,
  type Event,
} from "@markwhen/parser";
import type { DateTime } from "luxon";
const Calendar = defineAsyncComponent(async () => {
  const v = await import("v-calendar");
  return v.Calendar;
});
const columns = ref(1);
const calendarHolder = ref<HTMLDivElement>();
const selectedView = ref<RightSidebarView>("eventDetail");
useResizeObserver(calendarHolder, (entries) => {
  columns.value = Math.max(1, Math.ceil(entries[0].contentRect.width / 495));
});

const appStore = useAppStore();
const pageStore = usePageStore();
const sidebarStore = useSidebarStore();
const globalDetail = useGlobalEventDetailStore();
const settingsStore = useSettingsStore();
const { selection } = storeToRefs(globalDetail);

watch(
  () => pageStore.allPagesOrdered,
  (val, prev) => {
    if (appStore.isMobile && val.length !== prev.length) {
      sidebarStore.setRightVisible(false);
    }
  },
);

watch(
  () => pageStore.activePageId,
  () => {
    if (appStore.isMobile) {
      sidebarStore.setRightVisible(false);
    }
  },
);

const widthPx = computed(
  () => `${clampSidebarWidth(sidebarStore.rightTempWidth)}px`,
);

const fromMargin = computed(
  () => -clampSidebarWidth(sidebarStore.rightTempWidth) + "px",
);

const selectionPageState = computed(() => {
  const sel = selection.value;
  if (sel?.pageId == null) return undefined;
  return pageStore.pageStates[sel.pageId];
});

const detailEventPath = computed(() => selection.value?.path);

const eventNode = computed(() => {
  const pageState = selectionPageState.value;
  if (!pageState || !detailEventPath.value) return undefined;
  return pageState.eventFinder(detailEventPath).value as
    Event | EventGroup | undefined;
});

const parentPath = computed(() => {
  if (detailEventPath.value && detailEventPath.value.length > 1) {
    return detailEventPath.value.slice(0, -1);
  }
});

const parentGroup = computed(() => {
  const pageState = selectionPageState.value;
  if (!pageState || !parentPath.value) return undefined;
  return pageState.eventFinder(computed(() => parentPath.value!)).value as
    EventGroup | undefined;
});

const hasEvent = computed(() => !!eventNode.value && isEvent(eventNode.value));

const associatedPageState = computed(() => {
  const sel = selection.value;
  if (!sel || sel.pageId == null) return undefined;
  return pageStore.pageStates[sel.pageId];
});

const { eventRange, supplemental, matchedListItems, dateText } =
  useEventRefsExternal(
    computed(() => eventNode.value as Event),
    associatedPageState.value?.colorMap,
    () => (eventNode.value && isEvent(eventNode.value)) || false,
  );

const dateString = computed(() => {
  if (hasEvent.value) {
    return dateText.value;
  } else if (eventNode.value) {
    return dateRangeToString(range.value as DateRange);
  }
});

const range = computed(() => {
  if (hasEvent.value) {
    return toDateRange(eventRange.value!);
  } else if (eventNode.value) {
    return getRange(eventNode.value as EventGroup) as DateRange;
  }
});

const title = computed(() => {
  const node = eventNode.value as any;
  if (!node) {
    return "";
  }
  if (isEvent(node)) {
    const ed = node?.firstLine?.restTrimmed;
    if (!ed) {
      return "";
    }
    return toInnerHtml(
      ed.replace(COMPLETION_REGEX, (a: string, b: string) =>
        a.substring(b.length),
      ),
    );
  }
  return node.title ?? "";
});

const selectParent = () => {
  if (!parentPath.value) return;
  const sel = selection.value;
  globalDetail.setSelection({
    pageId: sel?.pageId ?? null,
    path: parentPath.value,
  });
};

function getRange(eventGroup: EventGroup) {
  let min: DateTime | undefined;
  let max: DateTime | undefined;
  for (const c of eventGroup.children) {
    if (isEvent(c)) {
      const dr = toDateRange(c.dateRangeIso);
      if (!min || +dr.fromDateTime < +min) {
        min = dr.fromDateTime;
      }
      if (!max || +dr.toDateTime > +max) {
        max = dr.toDateTime;
      }
    } else {
      const { fromDateTime, toDateTime } = getRange(c);
      if (!min || (toDateTime && +toDateTime < +min)) {
        min = fromDateTime;
      }
      if (!max || (fromDateTime && +fromDateTime > +max)) {
        max = toDateTime;
      }
    }
  }
  return {
    toDateTime: max,
    fromDateTime: min,
  };
}
</script>

<template>
  <Transition>
    <div
      id="rightSidebarPanel"
      v-show="sidebarStore.rightVisible"
      class="flex flex-col h-full border-zinc-300 dark:border-zinc-700 overflow-visible bg-zinc-100/90 dark:bg-zinc-900 relative flex-none shrink-0"
      :style="{ '--right-sidebar-width': widthPx }"
    >
      <RightSidebarResizeBar
        v-if="!appStore.isMobile"
        @temp-resize="sidebarStore.rightTempResizeDiff = $event"
      ></RightSidebarResizeBar>
      <RightSidebarTopBar v-model="selectedView"></RightSidebarTopBar>
      <template v-if="selectedView === 'eventDetail'">
        <div
          class="flex flex-row items-center justify-center border-b dark:border-zinc-700 shrink-0"
          ref="calendarHolder"
        >
          <Calendar
            borderless
            transparent
            color="indigo"
            expanded
            :is-dark="settingsStore.inferredDarkMode"
            :columns="columns"
          ></Calendar>
        </div>
        <div class="flex flex-col w-full h-full overflow-hidden pt-2">
          <EventDetailPaneTop></EventDetailPaneTop>
          <div
            class="flex flex-row items-center justify-between px-3 py-2 border-b dark:border-zinc-700"
            v-if="eventNode"
          >
            <div class="flex flex-col min-w-0">
              <div
                class="font-bold text-lg px-0 py-1 truncate"
                v-html="title"
              ></div>
            </div>
          </div>
          <div
            class="flex flex-col pt-2 grow shrink overflow-hidden"
            v-if="eventNode"
          >
            <div
              class="overflow-y-auto h-full grow pb-4"
              id="right-sidebar-scrollable"
            >
              <div class="flex flex-col overflow-hidden gap-2" v-if="eventNode">
                <div class="flex flex-col gap-1 pb-2">
                  <div class="flex flex-row" v-if="parentGroup">
                    <button
                      class="font-medium text-xs dark:text-zinc-400 text-zinc-500 flex flex-row items-center px-3"
                      @click="selectParent"
                    >
                      {{
                        parentGroup.title ||
                        (parentGroup.style === "group"
                          ? "(Group)"
                          : "(Section)")
                      }}
                      <span>
                        <svg
                          class="w-4 h-4"
                          focusable="false"
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path
                            d="M9.29 6.71c-.39.39-.39 1.02 0 1.41L13.17 12l-3.88 3.88c-.39.39-.39 1.02 0 1.41.39.39 1.02.39 1.41 0l4.59-4.59c.39-.39.39-1.02 0-1.41L10.7 6.7c-.38-.38-1.02-.38-1.41.01z"
                          ></path>
                        </svg>
                      </span>
                    </button>
                  </div>
                  <EventDetailWhen
                    :date-html="dateString"
                    :date-range="range!"
                    v-if="eventNode"
                  />
                  <div
                    class="pt-2 px-3"
                    v-if="
                      eventNode &&
                      (eventNode as any).properties &&
                      Object.keys((eventNode as any).properties).length > 0
                    "
                  >
                    <PropertiesTable
                      :properties="(eventNode as any).properties"
                    />
                  </div>
                </div>
                <EventMarkdown
                  class="px-3"
                  v-if="hasEvent"
                  :supplemental="supplemental || []"
                  :matched-list-items="matchedListItems || []"
                  :page-id="selection?.pageId!"
                />
              </div>
            </div>
          </div>
          <div
            class="flex items-center justify-center text-sm text-zinc-500 dark:text-zinc-400 h-full"
            v-else
          >
            No selection
          </div>
        </div>
      </template>
      <component
        v-else
        :is="
          productUi.rightSidebarViews?.find((view) => view.id === selectedView)
            ?.component
        "
      />
    </div>
  </Transition>
</template>

<style>
#rightSidebarPanel {
  width: var(--right-sidebar-width);
  flex-basis: var(--right-sidebar-width);
}

#rightSidebarPanel.v-enter-from {
  transform: translateX(100%);
  margin-left: v-bind(fromMargin);
}

#rightSidebarPanel.v-enter-to {
  transform: translateX(0px);
}

#rightSidebarPanel.v-enter-active,
#rightSidebarPanel.v-leave-active {
  transition:
    transform 0.3s cubic-bezier(0.25, 1, 0.5, 1),
    margin-left 0.3s cubic-bezier(0.25, 1, 0.5, 1);
}

#rightSidebarPanel.v-leave-from {
  transform: translateX(0px);
  margin-left: 0;
}

#rightSidebarPanel.v-leave-to {
  transform: translateX(100%);
  margin-left: v-bind(fromMargin);
}
</style>
