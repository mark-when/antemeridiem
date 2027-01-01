<script setup lang="ts">
import PageButtons from "./PageButtons/PageButtons.vue";
import { useChromeLayout } from "@/App/composables/useChromeLayout";

const props = defineProps<{
  paneId: number;
  i: number;
  isLast: boolean;
  isFirst: boolean;
}>();

const { drawerStyle } = useChromeLayout();
// const pages = usePageStore();
// const messages = computed(
//   () => unref(pages.activePageState?.markwhen.markwhen)?.parseMessages
// );
// const warnings = computed(() =>
//   messages.value?.filter((m) => m.type === "warning")
// );
// const errors = computed(() =>
//   messages.value?.filter((m) => m.type === "error")
// );

</script>

<template>
  <div
    data-mw-region="tabs"
    class="py-2 md:py-0 text-mw-text-muted z-10 pointer-events-auto bg-mw-tab flex flex-row drawer shrink-0 w-full min-w-0"
    :class="{
      'md:h-10': !!!drawerStyle,
    }"
    :style="drawerStyle"
  >
    <slot name="left"></slot>
    <PageButtons :paneId="paneId" />
    <slot name="right"></slot>
  </div>
</template>

<style scoped>
.drawer {
  -webkit-app-region: drag;
}

button {
  -webkit-app-region: no-drag;
}

@media (display-mode: window-controls-overlay) {
  .drawer::before {
    content: "";
    position: absolute;
    top: -1px;
    width: 100%;
    height: 1px;
    left: 0;
    background: var(--mw-border-default);
  }
  .drawer {
    position: fixed;
    /* Use the environment variable for the left anchoring with a fallback. */
    /* left: env(titlebar-area-x, 0); */
    /* Use the environment variable for the top anchoring with a fallback. */
    top: env(titlebar-area-y, 0);
    /* Use the environment variable for setting the width with a fallback. */
    width: env(titlebar-area-width, 100%);
    /* Use the environment variable for setting the height with a fallback. */
    height: var(--titlebar-height);
  }

  .sidebarToggle {
    border: none;
  }

  #links {
    display: none;
  }
}
</style>
