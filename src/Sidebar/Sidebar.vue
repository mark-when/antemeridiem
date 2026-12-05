<script setup lang="ts">
import { usePageStore } from "@/Pages/pageStore";
import SidebarPanel from "./SidebarPanel.vue";
import { useAppStore } from "@/App/appStore";
import { clampSidebarWidth, useSidebarStore } from "./sidebarStore";
import { computed, nextTick, ref, watch } from "vue";
import SidebarTouchInterceptor from "./SidebarTouchInterceptor.vue";
import DrawerSidebarSpacer from "./DrawerSidebarSpacer.vue";
import OpenTabs from "./OpenTabs.vue";
import { productUi } from "@/ProductPackages/productComposition";
import Files from "@/Menu/Account/Tree/Files.vue";
import Search from "@/Search/Search.vue";
import { useChromeLayout } from "@/App/composables/useChromeLayout";
import { useSettingsStore } from "@/Settings/settingsStore";

const appStore = useAppStore();
const settingsStore = useSettingsStore();
const sidebarStore = useSidebarStore();
const pageStore = usePageStore();
const { leftSidebarToggleSlotStyle, titlebarHeight } = useChromeLayout();

watch(
  () => pageStore.allPagesOrdered,
  (val, prev) => {
    if (appStore.isMobile && val.length !== prev.length) {
      sidebarStore.setVisible(false);
    }
  },
);

watch(
  () => pageStore.activePageId,
  () => {
    if (appStore.isMobile) {
      sidebarStore.setVisible(false);
    }
  },
);
const fromMargin = computed(
  () => -clampSidebarWidth(sidebarStore.tempWidth) + "px",
);

const selected = ref<"files" | "search">("files");
const searchComponent = ref<typeof Search>();
watch(selected, (s) => {
  if (s === "search") {
    nextTick(() => {
      searchComponent.value?.focusInput?.();
    });
  }
});
</script>

<template>
  <Transition>
    <div
      class="flex flex-col h-full"
      id="sidebarPanel"
      v-show="sidebarStore.visible"
    >
      <div
        id="sidebarTop"
        class="flex flex-row shrink-0 transition-[padding] dark:bg-zinc-900 bg-zinc-100 relative"
        :style="{
          height: titlebarHeight,
        }"
      >
        <div
          class="absolute top-0 h-full sidebarToggleNoDragRegion"
          :style="leftSidebarToggleSlotStyle"
        ></div>
        <DrawerSidebarSpacer
          class="ml-auto"
          v-model="selected"
        ></DrawerSidebarSpacer>
      </div>
      <div
        class="flex flex-row text-zinc-600 dark:text-zinc-200 overflow-y-auto items-center grow dark:bg-zinc-900 bg-zinc-100"
        :style="{ marginTop: '-1px' }"
      >
        <SidebarPanel>
          <div v-show="selected === 'files'">
            <OpenTabs v-if="settingsStore.showTabs"></OpenTabs>
            <Files v-if="settingsStore.showFiles"></Files>
            <component
              :is="productUi.cloudSidebar"
              v-if="productUi.cloudSidebar && settingsStore.showCloudTimelines"
            />
            <div class="mb-8"></div>
          </div>
          <Search v-show="selected === 'search'" ref="searchComponent"></Search>
        </SidebarPanel>
        <SidebarTouchInterceptor
          v-if="appStore.isMobile && sidebarStore.visible"
        ></SidebarTouchInterceptor>
      </div>
    </div>
  </Transition>
</template>

<style>
.timelineItemName {
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}

#sidebarTop {
  app-region: drag;
  -webkit-app-region: drag;
}

.sidebarToggleNoDragRegion {
  app-region: no-drag;
  -webkit-app-region: no-drag;
}

#sidebarPanel.v-enter-from {
  transform: translateX(calc(-100%)) !important;
  margin-right: v-bind(fromMargin);
}

#sidebarPanel.v-enter-to {
  transform: translateX(0px) !important;
  margin-right: 0;
}

#sidebarPanel.v-enter-active,
#sidebarPanel.v-leave-active {
  transition:
    transform 0.3s cubic-bezier(0.25, 1, 0.5, 1),
    margin-right 0.3s cubic-bezier(0.25, 1, 0.5, 1);
}

#sidebarPanel.v-leave-from {
  transform: translateX(0px) !important;
  margin-right: 0;
}

#sidebarPanel.v-leave-to {
  transform: translateX(calc(-100%)) !important;
  margin-right: v-bind(fromMargin);
}
</style>
