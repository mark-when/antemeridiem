import { unref, watch } from "vue";
import { useToolbarStore } from "./useToolbar";
import type { MenuType, MenuItem, LinkMenuItem } from "./menu";
import { isElectron } from "@/App/composables/isElectron";
import type {
  DesktopElectronAPI,
  ElectronMenuTemplateItem,
} from "@/types/desktopElectron";
import { setActivePinia, type Pinia } from "pinia";

const asLabel = (name: MenuItem["name"]): string => {
  const raw = unref(name);
  return typeof raw === "string" ? raw : String(raw);
};

const toTemplate = (
  menus: MenuType[],
  prefix: string[] = []
): ElectronMenuTemplateItem[] => {
  return menus
    .map((item, index) => {
      if (item === "spacer") {
        return {
          id: `${prefix.join(" > ")}-sep-${index}`,
          label: "",
          type: "separator" as const,
        };
      }
      const label = asLabel(item.name);
      const path = [...prefix, label];
      const submenu = item.menu
        ? toTemplate(unref(item.menu) ?? [], path)
        : undefined;
      const hasChecked =
        typeof item.checked !== "undefined" && !submenu?.length;
      return {
        id: path.join(" > "),
        label,
        type: hasChecked ? "checkbox" : "normal",
        checked: hasChecked ? !!unref(item.checked) : undefined,
        enabled: !(item.disabled && unref(item.disabled)),
        submenu,
        role: !submenu?.length ? item.role : undefined,
        accelerator: !submenu?.length ? item.accelerator : undefined,
      } satisfies ElectronMenuTemplateItem;
    })
    .filter(Boolean) as ElectronMenuTemplateItem[];
};

const findMenuItem = (
  menus: MenuType[],
  path: string[]
): MenuItem | LinkMenuItem | undefined => {
  if (!path.length) return undefined;
  const [head, ...rest] = path;
  for (const item of menus) {
    if (item === "spacer") continue;
    const label = asLabel(item.name);
    if (label !== head) continue;
    if (!rest.length) {
      return item as MenuItem;
    }
    const submenu = item.menu ? unref(item.menu) : undefined;
    if (submenu) {
      return findMenuItem(submenu, rest);
    }
  }
  return undefined;
};

const runMenuAction = (
  menus: MenuType[],
  id: string,
  electronAPI?: DesktopElectronAPI
) => {
  const parts = id.split(" > ").filter(Boolean);
  const item = findMenuItem(menus, parts);
  if (!item) return;
  const disabled = item.disabled && unref(item.disabled);
  if (disabled) return;
  const link = (item as LinkMenuItem).link;
  if (link) {
    // Prefer Electron openExternal when available to avoid popup blockers.
    if (electronAPI?.openExternal) {
      electronAPI.openExternal(link).catch(() => {});
    } else {
      window.open(link, "_blank");
    }
    return;
  }
  if (item.action) {
    item.action();
  }
};

export const setupElectronMenu = (pinia: Pinia) => {
  const electronAPI = window.electronAPI;
  if (!isElectron() || !electronAPI?.setApplicationMenu) {
    return;
  }

  setActivePinia(pinia);
  const toolbar = useToolbarStore();

  const sendTemplate = () => {
    const template = toTemplate(toolbar.menus);
    electronAPI.setApplicationMenu?.(template).catch((err) => {
      console.warn("[electron-menu] setApplicationMenu failed", err);
    });
  };

  watch(
    () => toolbar.menus,
    () => sendTemplate(),
    { deep: true, immediate: true }
  );

  electronAPI.onMenuAction?.((id) => {
    runMenuAction(toolbar.menus, id, electronAPI);
  });
};
