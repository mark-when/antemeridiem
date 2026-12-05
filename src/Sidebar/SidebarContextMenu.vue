<script setup lang="ts">
import { computed, ref } from "vue";
import ContextMenu from "@/ContextMenu/ContextMenu.vue";
import MenuOption from "@/ContextMenu/MenuOption.vue";
import { useNativeContextMenu } from "@/ContextMenu/useNativeContextMenu";
import { useSettingsStore } from "@/Settings/settingsStore";
import { productName, productUi } from "@/ProductPackages/productComposition";

const settingsStore = useSettingsStore();
const { showNativeContextMenu } = useNativeContextMenu();

const showingMenu = ref(false);
const menuPosition = ref({ x: 0, y: 0 });

const sections = [
  { key: "showTabs", label: "Tabs" },
  { key: "showFiles", label: "Files" },
  { key: "showCloudTimelines", label: productName },
] as const;
const visibleSections = sections.filter(
  (section) => productUi.cloudSidebar || section.key !== "showCloudTimelines",
);

type SectionSetting = (typeof sections)[number]["key"];

const sectionItems = computed(() =>
  visibleSections.map((section) => ({
    label: section.label,
    type: "checkbox" as const,
    checked: settingsStore[section.key],
    action: () => toggleSection(section.key),
  })),
);

const toggleSection = (setting: SectionSetting) => {
  settingsStore[setting] = !settingsStore[setting];
  showingMenu.value = false;
};

const openMenu = (event: MouseEvent) => {
  if (showNativeContextMenu(event, sectionItems.value)) {
    return;
  }

  menuPosition.value = {
    x: event.clientX,
    y: event.clientY,
  };
  showingMenu.value = true;
};
</script>

<template>
  <button
    @click.stop="openMenu"
    aria-label="Sidebar sections"
    class="p-1 dark:hover:bg-zinc-800 hover:bg-zinc-200 rounded-sm"
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="h-3 w-3"
    >
      <circle cx="12" cy="12" r="1" />
      <circle cx="12" cy="5" r="1" />
      <circle cx="12" cy="19" r="1" />
    </svg>
  </button>

  <Teleport to="body">
    <ContextMenu :position="menuPosition" v-model="showingMenu">
      <MenuOption
        v-for="section in visibleSections"
        :key="section.key"
        @click.stop="toggleSection(section.key)"
      >
        <svg
          v-if="settingsStore[section.key]"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-3 w-3"
        >
          <path d="m5 12 4 4L19 6" />
        </svg>
        <span v-else class="h-3 w-3"></span>
        {{ section.label }}
      </MenuOption>
    </ContextMenu>
  </Teleport>
</template>
