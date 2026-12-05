import { computed, ref, unref, watch } from "vue";
import type { MenuType } from "./menu";
import { useDraftsStore } from "@/Storage/draftsStore";
import { defineStore } from "pinia";
import { getOptionalApplicationSessionApi } from "@/AppServices/applicationHost";
import { useSettingsStore } from "@/Settings/settingsStore";
import { useSidebarStore } from "@/Sidebar/sidebarStore";
import { usePageStore } from "@/Pages/pageStore";
import { saveDocumentText } from "@/Documents/documentApiForStorage";
import { PendingPage } from "@/Pages/src/Page";
import { useShareStore } from "@/AppDialogs/shareStore";
import { useStorageStore } from "@/Storage/storageStore";
import { useCommandPaletteStore } from "@/CommandPalette/commandPaletteStore";
import {
  undo as undoCommand,
  redo as redoCommand,
  selectAll as selectAllCommand,
} from "@codemirror/commands";
import { useFileDialog } from "@vueuse/core";
import { acceptedMimeTypes, useUpload } from "@/AppServices/mediaUpload";
import { useCalendarStore } from "@/Calendar/useCalendar";
import {
  hostedServicesEnabled,
  productUi,
} from "@/ProductPackages/productComposition";

export const useToolbarStore = defineStore("toolbar", () => {
  const active = ref<string[]>([]);
  const draftsStore = useDraftsStore();
  const calendarStore = useCalendarStore();
  const commandPaletteStore = useCommandPaletteStore();

  const activeIndices = ref<number[]>([]);
  watch(
    active,
    (a) => {
      const indices = [];
      let m = menus.value as Exclude<MenuType, "spacer">[];
      for (const activeMenuName of a) {
        const index = m.findIndex((mi) => {
          return typeof mi !== "string" && mi.name === activeMenuName;
        });
        if (index >= 0) {
          indices.push(index);
        } else {
          return;
        }
        // @ts-ignore
        m = unref((m[index] as Exclude<MenuType, "spacer">).menu);
      }
      activeIndices.value = indices;
    },
    { deep: true },
  );

  const setActive = (name: string, level: number) => {
    active.value.splice(level, active.value.length - level, name);
  };

  const setInactive = (name: string, level: number) => {
    active.value.splice(level, active.value.length - level);
  };

  const clear = () => {
    active.value = [];
  };

  const clearLevel = (level: number) => {
    active.value.splice(level);
  };

  const session = getOptionalApplicationSessionApi();
  const settingsStore = useSettingsStore();
  const pageStore = usePageStore();
  const sidebarStore = useSidebarStore();
  const shareStore = useShareStore();
  const storageStore = useStorageStore();

  const shouldShowSignIn = computed(
    () => !session?.isSignedIn(),
  );

  const noPage = computed(() => {
    const no =
      !pageStore.activePageState?.page.storage ||
      pageStore.activePage instanceof PendingPage;
    return no;
  });

  const editorView = () =>
    unref(pageStore.activePageState?.codeMirror.editorView);

  const tryExecCommand = (
    command: "undo" | "redo" | "cut" | "copy" | "paste" | "selectAll",
  ) => {
    try {
      return document.execCommand(command);
    } catch (_err) {
      return false;
    }
  };

  const runUndo = () => {
    const cm = editorView();
    if (cm?.hasFocus) {
      undoCommand(cm);
      return;
    }
    tryExecCommand("undo");
  };

  const runRedo = () => {
    const cm = editorView();
    if (cm?.hasFocus) {
      redoCommand(cm);
      return;
    }
    tryExecCommand("redo");
  };

  const runSelectAll = () => {
    const cm = editorView();
    if (cm?.hasFocus) {
      selectAllCommand(cm);
      return;
    }
    tryExecCommand("selectAll");
  };

  const runClipboardCommand = (command: "cut" | "copy") => {
    const cm = editorView();
    if (cm?.hasFocus) {
      tryExecCommand(command);
      return;
    }
    tryExecCommand(command);
  };

  const pasteFromClipboard = async () => {
    const cm = editorView();
    if (cm?.hasFocus) {
      if (tryExecCommand("paste")) {
        return;
      }
      if (navigator.clipboard?.readText) {
        try {
          const text = await navigator.clipboard.readText();
          if (text) {
            cm.dispatch(cm.state.replaceSelection(text));
          }
        } catch (_err) {
          // ignore clipboard errors and fall back to default behavior
        }
      }
      return;
    }
    tryExecCommand("paste");
  };

  const fileMenu: MenuType = {
    name: "File",
    menu: [
      ...(productUi.calendarDialog
        ? ([
            {
              name: "Add to calendar...",
              disabled: noPage,
              action() {
                calendarStore.showingDialog = true;
              },
            },
            "spacer",
          ] as MenuType[])
        : []),
      {
        name: "New",
        menu: [
          {
            name: "Event",
            disabled: noPage,
            action() {
              // @ts-ignore
              pageStore.activePageState!.newEvent.showing = true;
            },
          },
          "spacer",
          {
            name: "Markdown note",
            action() {
              pageStore.createNew("markdown");
            },
          },
          {
            name: "Markwhen note",
            action() {
              pageStore.createNew("markwhen");
            },
          },
        ],
      },
      {
        name: "Open...",
        action() {
          storageStore.showingOpenDialog = true;
        },
      },
      {
        name: "Save",
        accelerator: "CommandOrControl+S",
        action() {
          const activePageState = pageStore.activePageState;
          if (activePageState) {
            void saveDocumentText(
              activePageState.page.storage,
              activePageState.codeMirror.currentText(),
            );
          }
        },
        disabled: noPage,
      },
      {
        name: "Save as...",
        action() {
          // @ts-ignore
          pageStore.activePageState!.exportDialogShowing = true;
        },
        disabled: noPage,
      },
      {
        name: productUi.exportOptions ? "Share & Export..." : "Export...",
        action() {
          // @ts-ignore
          pageStore.activePageState!.exportDialogShowing = true;
        },
        disabled: noPage,
      },
      "spacer",
      {
        name: computed(
          () => `Autosave is ${settingsStore.autosave ? "on" : "off"}`,
        ),
        action() {
          settingsStore.autosave = !settingsStore.autosave;
          return false;
        },
        checked: computed(() => settingsStore.autosave),
      },
      ...(hostedServicesEnabled
        ? ([
            "spacer" as const,
            {
              name: computed(() =>
                shouldShowSignIn.value ? "Sign in..." : "Sign out",
              ),
              action() {
                if (shouldShowSignIn.value) {
                  session?.requestSignIn();
                } else if (confirm("Sign out?")) {
                  void session!.signOut().catch(() => {
                    alert(
                      "Could not sign out. Check your connection and try again.",
                    );
                  });
                }
              },
            },
          ] as MenuType[])
        : []),
      "spacer",
      {
        name: "Settings",
        action() {
          settingsStore.showingDialog = true;
        },
      },
    ],
  };

  const panels = computed(() => pageStore.activePageState?.panels);
  const editorVisible = computed(
    () => !!unref(panels.value?.editorPanelState)?.visible,
  );
  const vizVisible = computed(
    () => !!unref(panels.value?.visualizationPanelState)?.visible,
  );
  const visualizations = computed(
    () => pageStore.activePageState?.visualizations,
  );
  const activePaneOrder = () => unref(pageStore.activePane)?.order ?? [];
  const hasActivePage = computed(
    () => typeof pageStore.activePageId === "number",
  );
  const hasMultipleTabs = computed(() => activePaneOrder().length > 1);

  const visMenu = computed(() => {
    return [
      {
        name: "Show all",
        action() {
          panels.value?.setVisibility("visualization", true);
          visualizations.value?.showPicker();
        },
      },
    ] as MenuType[];
  });
  const viewMenu: MenuType = {
    name: "View",
    menu: [
      {
        name: "Editor",
        checked: editorVisible,
        action() {
          panels.value?.setVisibility("editor", !editorVisible.value);
          return false;
        },
        disabled: noPage,
      },
      {
        name: computed(
          () =>
            unref(visualizations.value?.currentView)?.name ?? "Visualization",
        ),
        checked: vizVisible,
        action() {
          panels.value?.setVisibility("visualization", !vizVisible.value);
          return false;
        },
        disabled: noPage,
        menu: visMenu,
      },
      {
        name: "Command palette",
        accelerator: "CommandOrControl+P",
        action() {
          commandPaletteStore.show();
        },
      },
      "spacer",
      {
        name: "New tab",
        accelerator: "CommandOrControl+T",
        action() {
          pageStore.newEmptyPage();
        },
      },
      {
        name: "Close tab",
        accelerator: "CommandOrControl+W",
        disabled: computed(() => !hasActivePage.value),
        action() {
          const id = pageStore.activePageId;
          if (typeof id === "number") {
            pageStore.closePage(id);
          }
        },
      },
      {
        name: "Move to left tab",
        accelerator: "CommandOrControl+[",
        disabled: computed(() => !hasMultipleTabs.value),
        action() {
          const order = activePaneOrder();
          const idx = order.indexOf(pageStore.activePageId ?? -1);
          if (idx === -1 || order.length < 2) return;
          const nextIdx = idx === 0 ? order.length - 1 : idx - 1;
          pageStore.activePageId = order[nextIdx];
        },
      },
      {
        name: "Move to right tab",
        accelerator: "CommandOrControl+]",
        disabled: computed(() => !hasMultipleTabs.value),
        action() {
          const order = activePaneOrder();
          const idx = order.indexOf(pageStore.activePageId ?? -1);
          if (idx === -1 || order.length < 2) return;
          const nextIdx = idx === order.length - 1 ? 0 : idx + 1;
          pageStore.activePageId = order[nextIdx];
        },
      },
      "spacer",
      {
        name: "Left sidebar",
        checked: computed(() => sidebarStore.visible),
        action() {
          sidebarStore.toggle();
          return false;
        },
      },
      {
        name: "Right sidebar",
        checked: computed(() => sidebarStore.rightVisible),
        action() {
          sidebarStore.toggleRight();
          return false;
        },
      },
      {
        name: "Split pane",
        accelerator: "CommandOrControl+\\",
        action() {
          pageStore.activePageState?.split();
        },
        disabled: computed(() => noPage.value || !pageStore.canSplitPanes),
      },
      "spacer",
      {
        name: "Collapse all",
        action() {
          const cm = unref(pageStore.activePageState?.codeMirror);
          cm?.collapseAll();
        },
        disabled: noPage,
      },
      {
        name: "Expand all",
        action() {
          const cm = unref(pageStore.activePageState?.codeMirror);
          cm?.expandAll();
        },
        disabled: noPage,
      },
    ],
  };
  const editMenu: MenuType = {
    name: "Edit",
    menu: [
      {
        name: "Undo",
        action() {
          runUndo();
        },
        role: "undo",
        accelerator: "CommandOrControl+Z",
      },
      {
        name: "Redo",
        action() {
          runRedo();
        },
        role: "redo",
        accelerator: "CommandOrControl+Shift+Z",
      },
      "spacer",
      {
        name: "Cut",
        action() {
          runClipboardCommand("cut");
        },
        role: "cut",
        accelerator: "CommandOrControl+X",
      },
      {
        name: "Copy",
        action() {
          runClipboardCommand("copy");
        },
        role: "copy",
        accelerator: "CommandOrControl+C",
      },
      {
        name: "Paste",
        async action() {
          await pasteFromClipboard();
        },
        role: "paste",
        accelerator: "CommandOrControl+V",
      },
      {
        name: "Select All",
        action() {
          runSelectAll();
        },
        role: "selectAll",
        accelerator: "CommandOrControl+A",
      },
    ],
  };

  const { files, open, reset } = useFileDialog({
    accept: acceptedMimeTypes.join(", "),
  });

  watch(files, async (f) => {
    if (!f || upload.status.value === "uploading") {
      reset();
      return;
    }
    const fileArray: File[] = [];
    for (let i = 0; i < f.length; i++) {
      const item = f.item(i);
      item && fileArray.push(item);
    }
    await upload.uploadFiles(fileArray);
    reset();
  });

  const upload = useUpload();

  const insertMenu: MenuType = {
    name: "Insert",
    menu: [
      {
        name: "Event",
        action() {
          // @ts-ignore
          pageStore.activePageState!.newEvent.showing = true;
        },
        disabled: noPage,
      },
      ...(upload.available
        ? ([
            {
              name: "Image",
              disabled: noPage,
              action() {
                open();
              },
            },
          ] as MenuType[])
        : []),
    ],
  };
  const helpMenu = {
    name: "Help",
    menu: [
      { name: "Documentation", link: "https://docs.markwhen.com" },
      {
        name: "Github",
        link: "https://github.com/mark-when/antemeridiem",
      },
      {
        name: "Discord",
        link: "https://discord.gg/3rTpUD94ac",
      },
    ],
  };

  const menus = ref<MenuType[]>([
    fileMenu,
    editMenu,
    viewMenu,
    insertMenu,
    helpMenu,
  ]);

  watch(
    menus,
    (val, oldVal) => {
      const newActive: string[] = [];
      let m = val as Exclude<MenuType, "spacer">[];
      for (const i of activeIndices.value) {
        newActive.push(unref(m[i].name));
        m = m[i].menu as Exclude<MenuType, "spacer">[];
      }
      active.value = newActive;
    },
    { deep: true },
  );

  return {
    active,
    setActive,
    setInactive,
    clear,
    clearLevel,
    menus,
  };
});
