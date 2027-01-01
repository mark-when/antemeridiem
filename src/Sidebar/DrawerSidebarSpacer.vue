<script setup lang="ts">
import { useSidebarStore } from "@/Sidebar/sidebarStore";
import { computed } from "vue";
import { useSettingsStore } from "@/Settings/settingsStore";
import SidebarButton from "@/Drawer/SidebarButton.vue";
import { useChromeLayout } from "@/App/composables/useChromeLayout";

const sidebarStore = useSidebarStore();
const settingsStore = useSettingsStore();
const { drawerSidebarSpacerWidth } = useChromeLayout();

const clss = computed(() => {
  if (sidebarStore.visible) {
    return "h-full shrink-0";
  }
  return "";
});

const width = drawerSidebarSpacerWidth;
const model = defineModel<"files" | "search">();
const files = computed({
  get() {
    return model.value === "files";
  },
  set(v) {
    model.value = v ? "files" : "search";
  },
});
const search = computed({
  get() {
    return model.value === "search";
  },
  set(v) {
    model.value = v ? "search" : "files";
  },
});
</script>

<template>
  <Transition>
    <div
      v-show="sidebarStore.visible"
      id="drawerSidebarSpacer"
      class="shrink-0 flex items-center px-2 relative gap-1 ml-auto"
      :class="clss"
    >
      <UTooltip text="Files" arrow>
        <SidebarButton :selected="files" @click="files = true">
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
            class="w-4.5 h-4.5"
          >
            <path
              d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"
            />
            <path d="M2 10h20" />
          </svg>
        </SidebarButton>
      </UTooltip>
      <UTooltip text="Search" arrow>
        <SidebarButton :selected="search" @click="search = true">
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
            <path d="m21 21-4.34-4.34" />
            <circle cx="11" cy="11" r="8" />
          </svg>
        </SidebarButton>
      </UTooltip>
      <UTooltip text="Settings" arrow>
        <SidebarButton
          aria-label="Open settings"
          :selected="false"
          @click="settingsStore.showingDialog = true"
          ><svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="2"
            stroke="currentColor"
            class="w-5 h-5"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z"
            />
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
            />
          </svg>
        </SidebarButton>
      </UTooltip>
    </div>
  </Transition>
</template>

<style scoped>
#drawerSidebarSpacer.v-enter-from,
#drawerSidebarSpacer.v-leave-to {
  width: 0;

  svg {
    width: 0;
    height: 0;
  }
  button {
    padding: 0;
  }
}

#drawerSidebarSpacer.v-enter-to,
#drawerSidebarSpacer.v-leave-from {
  width: v-bind(width);

  svg {
    width: 1.25rem;
    height: 1.25rem;
  }
}

#drawerSidebarSpacer:not(
  .v-enter-from,
  .v-leave-to,
  .v-enter-to,
  .v-leave-from
) {
  width: v-bind(width);
}
svg {
  width: 1.25rem;
  height: 1.25rem;
}
#drawerSidebarSpacer.v-enter-active,
#drawerSidebarSpacer.v-leave-active {
  transition: width 0.3s cubic-bezier(0.25, 1, 0.5, 1);

  svg {
    transition:
      width 0.3s cubic-bezier(0.25, 1, 0.5, 1),
      height 0.3s cubic-bezier(0.25, 1, 0.5, 1);
  }
}
#drawerSidebarSpacer {
  app-region: drag;
  -webkit-app-region: drag;
}
</style>
