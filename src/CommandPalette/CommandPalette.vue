<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { useMagicKeys, useMediaQuery } from "@vueuse/core";
import { useCommandPaletteStore } from "./commandPaletteStore";
import { usePageStore } from "@/Pages/pageStore";
import { useDraftsStore } from "@/Storage/draftsStore";
import { useSettingsStore } from "@/Settings/settingsStore";
import { isElectron } from "@/App/composables/isElectron";
import { productName } from "@/ProductPackages/productComposition";
import type { CliPathStatus } from "@/types/desktopElectron";
import {
  Search,
  Check,
  ArrowLeft,
  ChevronRight,
  X,
  LoaderCircle,
} from "lucide-vue-next";

type CommandItem = {
  id: string;
  label: string;
  description?: string;
  suffix?: string;
  kbds?: Array<{ value: string }>;
  onSelect: () => void;
};

const commandPalette = useCommandPaletteStore();
const pageStore = usePageStore();
const draftsStore = useDraftsStore();
const settingsStore = useSettingsStore();
const isMobile = useMediaQuery("(max-width: 1023px)");
const dialog = ref<HTMLDialogElement>();
const commandPaletteContainer = ref<HTMLDivElement>();
const closing = ref(false);
const cliPathStatus = ref<CliPathStatus | null>(null);
const hasCliPathControls = computed(
  () =>
    isElectron() &&
    typeof window !== "undefined" &&
    Boolean(window.electronAPI?.installCliInPath),
);

const refreshCliPathStatus = async () => {
  if (!hasCliPathControls.value || !window.electronAPI?.getCliPathStatus) {
    return;
  }
  try {
    cliPathStatus.value = await window.electronAPI.getCliPathStatus();
  } catch (error) {
    console.error("Failed to check CLI PATH status", error);
  }
};

const handleInstallCliInPath = async () => {
  const install = window.electronAPI?.installCliInPath;
  if (!install) {
    return;
  }
  try {
    const result = await install();
    cliPathStatus.value = result.status;
    if (result.ok) {
      const details = [
        `Installed 'mw' command in PATH${result.status.installPath ? ` (${result.status.installPath})` : ""}.`,
        result.status.warning,
        "Open a new terminal window to use 'mw'.",
      ]
        .filter(Boolean)
        .join("\n\n");
      alert(details);
    } else {
      alert(result.error || "Could not install 'mw' command in PATH.");
    }
  } catch (error) {
    alert(
      error instanceof Error
        ? error.message
        : "Could not install 'mw' command in PATH.",
    );
  }
};

const handleUninstallCliFromPath = async () => {
  const uninstall = window.electronAPI?.uninstallCliFromPath;
  if (!uninstall) {
    return;
  }
  try {
    const result = await uninstall();
    cliPathStatus.value = result.status;
    if (result.ok) {
      alert("Removed 'mw' command from PATH.");
    } else {
      alert(result.error || "Could not uninstall 'mw' command from PATH.");
    }
  } catch (error) {
    alert(
      error instanceof Error
        ? error.message
        : "Could not uninstall 'mw' command from PATH.",
    );
  }
};
const { ctrl, meta, p } = useMagicKeys({
  passive: false,
  onEventFired(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "p") {
      e.preventDefault();
    }
  },
});

watch(
  () => (ctrl.value || meta.value) && p.value,
  (pressed) => {
    if (pressed) {
      commandPalette.show();
    }
  },
);

const commands = computed<CommandItem[]>(() => [
  ...(pageStore.canSplitPanes
    ? [
        {
          id: "split-pane",
          label: "Split pane",
          suffix: "Open a second editor pane",
          kbds: [{ value: "meta" }, { value: "\\" }],
          onSelect: () => pageStore.activePageState?.split(),
        },
      ]
    : []),
  {
    id: "new-tab",
    label: "New tab",
    suffix: "Open a new empty document",
    kbds: [{ value: "meta" }, { value: "T" }],
    onSelect: () => pageStore.newEmptyPage(),
  },
  {
    id: "close-tab",
    label: "Close tab",
    suffix: "Close the active document",
    kbds: [{ value: "meta" }, { value: "W" }],
    onSelect: () => {
      const id = pageStore.activePageId;
      if (typeof id === "number") {
        pageStore.closePage(id);
      }
    },
  },
  {
    id: "prev-tab",
    label: "Previous tab",
    suffix: "Switch to the tab on the left",
    kbds: [{ value: "meta" }, { value: "[" }],
    onSelect: () => {
      const pane = pageStore.activePane;
      const activeId = pageStore.activePageId;
      const order = pane?.order ?? [];
      const idx = order.indexOf(activeId ?? -1);
      if (idx > 0) {
        pageStore.activePageId = order[idx - 1];
      }
    },
  },
  {
    id: "next-tab",
    label: "Next tab",
    suffix: "Switch to the tab on the right",
    kbds: [{ value: "meta" }, { value: "]" }],
    onSelect: () => {
      const pane = pageStore.activePane;
      const activeId = pageStore.activePageId;
      const order = pane?.order ?? [];
      const idx = order.indexOf(activeId ?? -1);
      if (idx >= 0 && idx < order.length - 1) {
        pageStore.activePageId = order[idx + 1];
      }
    },
  },
  {
    id: "new-document",
    label: "New document",
    suffix: "Create a new offline document",
    kbds: [{ value: "meta" }, { value: "N" }],
    onSelect: () => {
      draftsStore.showingDialog = true;
    },
  },
  {
    id: "appearance-reset-theme-snippets",
    label: "Appearance: Reset theme and disable all CSS snippets",
    suffix: "Restore Default theme, clear accent override, and turn off snippets",
    onSelect: () => {
      settingsStore.resetThemeAndDisableSnippets();
    },
  },
  ...(hasCliPathControls.value
    ? [
        {
          id: "install-cli-path",
          label: "Install 'mw' command in PATH",
          suffix: cliPathStatus.value?.installed
            ? `Already installed (${cliPathStatus.value.installPath})`
            : cliPathStatus.value?.installedByOtherApp
              ? `Currently linked to ${cliPathStatus.value.installedByOtherApp} — switch to ${productName}`
              : cliPathStatus.value &&
                  !cliPathStatus.value.supported &&
                  cliPathStatus.value.warning
                ? cliPathStatus.value.warning
                : "Add the 'mw' CLI command to your terminal PATH",
          onSelect: () => {
            void handleInstallCliInPath();
          },
        },
        {
          id: "uninstall-cli-path",
          label: "Uninstall 'mw' command in PATH",
          suffix: cliPathStatus.value?.installed
            ? `Remove ${cliPathStatus.value.installPath ?? "'mw'"} from your terminal PATH`
            : cliPathStatus.value?.installedByOtherApp
              ? `Currently linked to ${cliPathStatus.value.installedByOtherApp}`
              : "Remove the 'mw' CLI command from your terminal PATH",
          onSelect: () => {
            void handleUninstallCliFromPath();
          },
        },
      ]
    : []),
]);

const groups = computed(() => [
  {
    id: "actions",
    items: commands.value.map((i) => ({
      ...i,
      onSelect: () => {
        i.onSelect();
        closeDialog();
      },
    })),
  },
]);

const closeDialog = () => {
  commandPalette.hide();
};

const backdropClick = (e: MouseEvent | TouchEvent) => {
  const target =
    e instanceof MouseEvent
      ? (e.target as HTMLElement)
      : (e.touches[0].target as HTMLElement);
  if (target.nodeName === "DIALOG" && target === dialog.value) {
    closeDialog();
  }
};

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === "Escape") {
    e.preventDefault();
    closeDialog();
  }
};

const syncDialogOpen = (open: boolean) => {
  if (open) {
    void refreshCliPathStatus();
    dialog.value?.showModal();
    nextTick(() => {
      const input = commandPaletteContainer.value?.querySelector("input");
      if (input instanceof HTMLInputElement) {
        input.focus();
        input.select();
      }
    });
  } else {
    closing.value = true;
    setTimeout(() => {
      closing.value = false;
      dialog.value?.close();
      nextTick(() => {
        const sb = document.getElementsByClassName("tsb");
        (sb.item(0) as HTMLDivElement | null)?.parentElement?.focus();
      });
    }, 100);
  }
};

watch(
  () => commandPalette.open,
  (open) => {
    syncDialogOpen(open);
  },
);

onMounted(() => {
  if (commandPalette.open) {
    syncDialogOpen(true);
  }
});
</script>

<template>
  <dialog
    ref="dialog"
    data-mw-region="dialog"
    class="lg:mt-32 rounded-lg mx-auto"
    :class="{
      closing,
      'overflow-visible': true,
    }"
    @click.capture="backdropClick"
    @keydown.stop="handleKeydown"
  >
    <div
      class="w-full lg:shadow-xl flex-col p-0 bg-mw-dialog text-mw-text lg:border-2 border-mw-border lg:rounded-lg"
    >
      <header v-if="isMobile" class="flex flex-row draggable select-none">
        <div
          class="p-2 pl-4 flex flex-row items-center text-mw-text text-sm font-bold"
        >
          Command palette
        </div>
        <button
          class="ml-auto p-1 m-2 hover:bg-mw-hover active:text-mw-text text-mw-text-muted rounded-sm"
          @click="closeDialog"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-5 w-5"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fill-rule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clip-rule="evenodd"
            ></path>
          </svg>
        </button>
        <div class="py-1 my-2">
          <div class="h-5 w-0"></div>
        </div>
      </header>
      <div
        ref="commandPaletteContainer"
        class="command-palette-shell lg:min-w-128"
      >
        <UCommandPalette
          :icon="Search"
          :selected-icon="Check"
          :back-icon="ArrowLeft"
          :close-icon="X"
          :children-icon="ChevronRight"
          :loading-icon="LoaderCircle"
          :groups="groups"
          placeholder="Search commands"
        ></UCommandPalette>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
@reference "../index.css";

@media (min-width: 1024px) {
  dialog {
    max-height: 70%;
  }
}
@media (max-width: 1023px) {
  dialog:not(.isMobileSheet) {
    max-height: 100vh;
    max-width: 100vw;
    width: calc(
      100% - env(safe-area-inset-left, 0px) - env(safe-area-inset-left, 0px)
    );
    height: calc(100% - env(safe-area-inset-bottom, 0px));

    &[open] {
      margin-top: 0;
    }

    header {
      width: env(titlebar-area-width, 100%);
      margin-left: env(titlebar-area-x, 0px);
    }
  }

  dialog.isMobileSheet {
    border-top-left-radius: 0.5rem;
    border-top-right-radius: 0.5rem;
    box-shadow:
      0 -5px 15px -3px rgb(0 0 0 / 0.1),
      0 -1px 6px -4px rgb(0 0 0 / 0.1);
    width: 100%;
    max-width: 100%;
    top: 100%;
    transform: translateY(-50%);
    animation: slide-in 0.5s;
    animation-timing-function: cubic-bezier(0.25, 1, 0.5, 1);
    padding-bottom: env(safe-area-inset-bottom, 0px);

    &.closing {
      animation: slide-out 0.5s;
      animation-timing-function: cubic-bezier(0.25, 1, 0.5, 1);
    }

    &::backdrop {
      background-color: var(--mw-bg-backdrop);
    }
  }
}

.dark {
  dialog {
    &::backdrop {
      @apply backdrop-brightness-50;
    }
  }
}

dialog {
  min-width: calc(min(400px, 100%));
  animation: fade-in-scale 0.15s;
  animation-timing-function: cubic-bezier(0.25, 1, 0.5, 1);
  opacity: 0;

  &::backdrop {
    @apply bg-transparent backdrop-brightness-75;
    animation: fade-in 0.15s;
    animation-timing-function: cubic-bezier(0.25, 1, 0.5, 1);
  }
  &.closing {
    display: flex;
    animation: fade-out-scale 0.15s;

    &::backdrop {
      animation: fade-out 0.15s;
    }
  }

  &[open] {
    display: flex;
    opacity: 1;
    scale: 1;
  }

  &:not([open]) {
    opacity: 0;
  }
}

@keyframes slide-in {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(-50%);
  }
}

@keyframes slide-out {
  from {
    transform: translateY(-50%);
  }
  to {
    transform: translateY(50%);
  }
}

@keyframes fade-out-scale {
  from {
    opacity: 1;
    scale: 1;
  }
  to {
    opacity: 0;
    scale: 0.95;
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes fade-in-scale {
  from {
    opacity: 0;
    scale: 0.95;
  }
  to {
    opacity: 1;
    scale: 1;
  }
}

@keyframes fade-out {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
</style>
