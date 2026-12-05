<script setup lang="ts">
import Dialog from "@/Dialog/Dialog.vue";
import { useSettingsStore } from "@/Settings/settingsStore";
import Tabbed from "@/Dialog/Tabbed.vue";
import GeneralSettings from "./AppearanceSettings.vue";
import TabButton from "@/Dialog/TabButton.vue";
import EditorSettings from "./EditorSettings.vue";

import { computed } from "vue";
import { productUi } from "@/ProductPackages/productComposition";
import type { SettingsContribution } from "@/ProductPackages/productUi";
import {
  SETTINGS_APPEARANCE_INDEX,
  SETTINGS_EDITOR_INDEX,
} from "./settingsNavigation";

const settingsStore = useSettingsStore();

const options: SettingsContribution[] = [
  {
    index: SETTINGS_APPEARANCE_INDEX,
    title: "Appearance",
    iconSvg: `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" width="40" height="40" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round">
   <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
   <path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"></path>
   <path d="M12 3l0 18"></path>
   <path d="M12 9l4.65 -4.65"></path>
   <path d="M12 14.3l7.37 -7.37"></path>
   <path d="M12 19.6l8.85 -8.85"></path>
</svg>`,
    component: GeneralSettings,
  },
  {
    index: SETTINGS_EDITOR_INDEX,
    title: "Editor",
    iconSvg: `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" width="40" height="40" viewBox="1 1 22 22" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round">
   <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
   <path d="M10 12h4"></path>
   <path d="M9 4a3 3 0 0 1 3 3v10a3 3 0 0 1 -3 3"></path>
   <path d="M15 4a3 3 0 0 0 -3 3v10a3 3 0 0 0 3 3"></path>
</svg>`,
    component: EditorSettings,
  },
  ...productUi.settings,
].sort((a, b) => a.index - b.index);

// Numeric tab IDs remain compatible with existing settings navigation.
const selectedOption = computed(
  () =>
    options.find(
      (option) => option.index === settingsStore.currentSettingIndex,
    ) ?? options[0],
);
</script>

<template>
  <Dialog
    v-model="settingsStore.showingDialog"
    class="lg:h-[600px] lg:w-[800px] overflow-hidden"
  >
    <template #header>
      <div
        class="ml-2 p-2 flex flex-row items-center dark:text-white text-zinc-800 text-sm font-bold"
      >
        Settings
      </div></template
    >
    <Tabbed>
      <template #tabs>
        <TabButton
          v-for="option in options"
          :key="option.index"
          :selected="selectedOption.index === option.index"
          @click="settingsStore.currentSettingIndex = option.index"
          ><svg
            class="h-4 w-4"
            focusable="false"
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="currentColor"
            tabindex="-1"
            v-if="option.iconPath"
          >
            <path :d="option.iconPath"></path>
          </svg>
          <div class="h-4 w-4" v-else v-html="option.iconSvg"></div>
          <span class="text-sm overflow-hidden text-ellipsis whitespace-pre">{{
            option.title
          }}</span></TabButton
        ></template
      >
      <template #tabContent>
        <KeepAlive>
          <component
            :is="selectedOption.component"
            v-bind="selectedOption.props || {}"
          ></component>
        </KeepAlive>
      </template>
    </Tabbed>
  </Dialog>
</template>

<style scoped></style>
