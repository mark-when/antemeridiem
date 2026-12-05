<script setup lang="ts">
import SettingsSelect from "./SettingsSelect.vue";
import { useSettingsStore } from "./settingsStore.ts";
import { themeOptions } from "./settings.types.ts";
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import Switch from "@/utilities/Switch.vue";
import { computed, onMounted, ref } from "vue";
import SettingsSubsection from "./SettingsSubsection.vue";
import {
  hostedServicesEnabled,
  productName,
  productUi,
} from "@/ProductPackages/productComposition";

const settingsStore = useSettingsStore();
const ists = ref(false);

onMounted(() => {
  ists.value = useIsTouchscreen().isTouchscreen.value;
});
</script>

<template>
  <div class="flex flex-col gap-6 pb-6">
    <SettingsSubsection>
      <div class="flex flex-col gap-2">
        <div class="flex font-medium text-sm items-center justify-center">
          <label for="theme" class="mr-auto">Theme</label>
          <SettingsSelect v-model="settingsStore.theme" id="theme">
            <option v-for="themeOption in themeOptions">
              {{ themeOption }}
            </option>
          </SettingsSelect>
        </div>
        <div class="mx-2 flex font-bold text-sm" v-if="ists">
          <label for="useSidebarScroller" class="mr-auto"
            >Use sidebar scroller</label
          >
          <Switch v-model="settingsStore.useSidebarScroller"></Switch>
        </div>
      </div>
      <div class="flex flex-col text-sm" v-if="hostedServicesEnabled">
        <div class="flex flex-row items-center justify-center">
          <label for="showMarkwhenUpdates" class="mr-auto font-medium"
            >Show markwhen updates on new tab page</label
          >
          <Switch
            id="showMarkwhenUpdates"
            v-model="settingsStore.showMarkwhenUpdates"
          ></Switch>
        </div>
      </div>
    </SettingsSubsection>
    <SettingsSubsection title="Sidebar">
      <div class="flex flex-col text-sm gap-2">
        <div class="flex flex-row items-center justify-center">
          <label for="showTabs" class="mr-auto font-medium">Tabs</label>
          <Switch id="showTabs" v-model="settingsStore.showTabs"></Switch>
        </div>
        <div class="flex flex-row items-center justify-center">
          <label for="showFiles" class="mr-auto font-medium">Files</label>
          <Switch id="showFiles" v-model="settingsStore.showFiles"></Switch>
        </div>
        <div
          v-if="productUi.cloudSidebar"
          class="flex flex-row items-center justify-center"
        >
          <label for="showCloudTimelines" class="mr-auto font-medium">{{
            productName
          }}</label>
          <Switch
            id="showCloudTimelines"
            v-model="settingsStore.showCloudTimelines"
          ></Switch>
        </div>
      </div>
    </SettingsSubsection>
  </div>
</template>
