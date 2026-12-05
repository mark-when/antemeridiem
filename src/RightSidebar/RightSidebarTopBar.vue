<script setup lang="ts">
import { useChromeLayout } from "@/App/composables/useChromeLayout";
import SidebarButton from "@/Drawer/SidebarButton.vue";
import { computed, ref } from "vue";
import { usePwa } from "@/App/composables/usePwa";
import Spinner from "@/utilities/Spinner.vue";
import { useElectronUpdate } from "@/App/composables/useElectronUpdate";

import { productUi } from "@/ProductPackages/productComposition";

export type RightSidebarView = string;

const {
  needRefresh,
  updateServiceWorker,
  showInstallPrompt,
  install,
  isInstalled,
} = usePwa();

const { electronUpdateAvailable, installElectronUpdate } = useElectronUpdate();
const updating = ref(false);
const hasUpdate = computed(
  () => needRefresh.value || electronUpdateAvailable.value,
);
const updateTooltip = computed(() =>
  electronUpdateAvailable.value ? "Update and Restart" : "Update",
);
const update = async () => {
  updating.value = true;
  if (electronUpdateAvailable.value) {
    const didStartInstall = await installElectronUpdate();
    if (!didStartInstall) {
      updating.value = false;
    }
    return;
  }

  await updateServiceWorker();
};
const { rightDrawerSidebarSpacerWidth, rightSidebarTopSpacerStyle } =
  useChromeLayout();

const selection = defineModel<RightSidebarView>({ required: true });
</script>

<template>
  <div
    class="shrink-0 flex items-center justify-end mr-auto gap-1"
    :style="[
      rightSidebarTopSpacerStyle,
      { width: rightDrawerSidebarSpacerWidth },
    ]"
  >
    <UTooltip text="Install" arrow v-if="showInstallPrompt && !isInstalled">
      <SidebarButton :selected="false" @click="install">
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
          class="h-5 w-5"
        >
          <path d="M12 13V7" />
          <path d="m15 10-3 3-3-3" />
          <rect width="20" height="14" x="2" y="3" rx="2" />
          <path d="M12 17v4" />
          <path d="M8 21h8" />
        </svg>
      </SidebarButton>
    </UTooltip>
    <UTooltip :text="updateTooltip" arrow v-if="hasUpdate">
      <SidebarButton
        :selected="false"
        @click="update"
        :disabled="updating"
        class="hover:dark:bg-emerald-900/50! dark:text-emerald-500! text-emerald-800! hover:bg-emerald-600/20!"
      >
        <Spinner v-if="updating" class="h-4 w-4"></Spinner>
        <svg
          v-else
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-5 w-5"
        >
          <path d="M12 2a10 10 0 0 1 7.38 16.75" />
          <path d="m16 12-4-4-4 4" />
          <path d="M12 16V8" />
          <path d="M2.5 8.875a10 10 0 0 0-.5 3" />
          <path d="M2.83 16a10 10 0 0 0 2.43 3.4" />
          <path d="M4.636 5.235a10 10 0 0 1 .891-.857" />
          <path d="M8.644 21.42a10 10 0 0 0 7.631-.38" />
        </svg>
      </SidebarButton>
    </UTooltip>
    <UTooltip text="Event detail" arrow>
      <SidebarButton
        aria-label="Event detail"
        :selected="selection === 'eventDetail'"
        @click="selection = 'eventDetail'"
        ><svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-5 w-5"
        >
          <rect width="18" height="18" x="3" y="4" rx="2" />
          <path d="M16 2v4" />
          <path d="M3 10h18" />
          <path d="M8 2v4" />
          <path d="M17 14h-6" />
          <path d="M13 18H7" />
          <path d="M7 14h.01" />
          <path d="M17 18h.01" /></svg
      ></SidebarButton>
    </UTooltip>
    <UTooltip
      v-for="view in productUi.rightSidebarViews || []"
      :key="view.id"
      :text="view.title"
      arrow
    >
      <SidebarButton
        :aria-label="view.title"
        :selected="selection === view.id"
        @click="selection = view.id"
      >
        <span v-html="view.iconSvg" />
      </SidebarButton>
    </UTooltip>
  </div>
</template>

<style scoped>
div {
  app-region: drag;
  -webkit-app-region: drag;
}

:deep(button) {
  app-region: no-drag;
  -webkit-app-region: no-drag;
}
</style>
