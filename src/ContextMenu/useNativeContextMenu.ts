import { isElectron } from "@/App/composables/isElectron";
import type { ElectronMenuTemplateItem } from "@/types/desktopElectron";
import { onUnmounted } from "vue";

type NativeContextMenuItem = Omit<ElectronMenuTemplateItem, "id" | "submenu"> & {
  id?: string;
  action?: () => void | Promise<void>;
  submenu?: NativeContextMenuItem[];
};

const actionRegistry = new Map<string, () => void | Promise<void>>();
let listening = false;
let nextMenuId = 0;

const ensureListener = () => {
  if (listening) {
    return;
  }
  window.electronAPI?.onContextMenuAction?.((id) => {
    const action = actionRegistry.get(id);
    if (!action) {
      return;
    }
    Promise.resolve(action()).catch((error) => {
      console.error("[native-context-menu] action failed", error);
    });
  });
  listening = true;
};

const toTemplateItems = (
  items: NativeContextMenuItem[],
  prefix: string,
  ids: string[],
): ElectronMenuTemplateItem[] =>
  items.map((item, index) => {
    const id = item.id ? `${prefix}:${item.id}` : `${prefix}:item-${index}`;
    const templateItem: ElectronMenuTemplateItem = {
      id,
      label: item.label,
      type: item.type,
      enabled: item.enabled,
      checked: item.checked,
      role: item.role,
      accelerator: item.accelerator,
      submenu: item.submenu
        ? toTemplateItems(item.submenu, id, ids)
        : undefined,
    };

    if (!item.submenu && item.type !== "separator" && item.action) {
      actionRegistry.set(id, item.action);
      ids.push(id);
    }

    return templateItem;
  });

export const useNativeContextMenu = () => {
  const ownedIds = new Set<string>();

  const clearOwnedIds = () => {
    ownedIds.forEach((id) => actionRegistry.delete(id));
    ownedIds.clear();
  };

  onUnmounted(clearOwnedIds);

  const showNativeContextMenu = (
    event: MouseEvent,
    items: NativeContextMenuItem[],
  ) => {
    if (!isElectron() || !window.electronAPI?.showContextMenu) {
      return false;
    }

    ensureListener();
    clearOwnedIds();

    const ids: string[] = [];
    const prefix = `context-${++nextMenuId}`;
    const templateItems = toTemplateItems(items, prefix, ids);
    ids.forEach((id) => ownedIds.add(id));

    window.electronAPI
      .showContextMenu({
        x: event.clientX,
        y: event.clientY,
        items: templateItems,
      })
      .catch((error) => {
        console.error("[native-context-menu] failed to show", error);
      });

    return true;
  };

  return { showNativeContextMenu };
};
