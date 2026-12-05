<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import StorageHeader from "@/Sidebar/StorageHeader.vue";
import { useOpenFile } from "@/Sidebar/composables/useOpenFile";
import { PendingPage } from "@/Pages/src/Page";
import { usePageStore } from "@/Pages/pageStore";
import FileRoot from "./FileRoot.vue";
import {
  FileHandleStorage,
  inferFileType,
  type FileType,
} from "@/Storage/Storager";
import {
  hasFileSystemObserver,
  observeFileSystemHandle,
} from "@/Storage/fileSystemObserver";
import { treeUi } from "./composables/useTreeUi";
import ContextMenu from "@/ContextMenu/ContextMenu.vue";
import MenuOption from "@/ContextMenu/MenuOption.vue";
import MenuSpacer from "@/Editor/CodeMirror/NodeOptionsMenu/MenuSpacer.vue";
import { useNativeContextMenu } from "@/ContextMenu/useNativeContextMenu";
import InlineEditItem from "@/Menu/Account/Tree/InlineEditItem.vue";
import type { TreeItemSelectEvent } from "reka-ui";
import { get, set } from "idb-keyval";
import { isElectron } from "@/App/composables/isElectron";
import BuildTreeWorker from "./buildTree.worker.ts?worker";
import {
  clearFileSearchRoot,
  indexFileHandle,
  pruneFileSearchRoot,
} from "@/Search/useFileSearch";
import { getOptionalDocumentRefForFile } from "@/Documents/documentHost";
import SidebarContextMenu from "@/Sidebar/SidebarContextMenu.vue";
import { useSettingsStore } from "@/Settings/settingsStore";

type LocalTreeItem = {
  key: string;
  label: string;
  icon?: string;
  kind: "file" | "directory";
  relativePath: string;
  rootId: string;
  leaf?: boolean;
  children?: LocalTreeItem[];
  fileType?: FileType;
  slot?: string;
  class?: string;
  ui?: {
    item?: string;
    itemWithChildren?: string;
    link?: string;
  };
};

type LocalRoot = {
  id: string;
  name: string;
  handle: FileSystemDirectoryHandle;
  items: LocalTreeItem[];
  expandedKeys: string[];
  selected: LocalTreeItem[];
  loading: boolean;
  requiresOpen: boolean;
};

type StoredDirectoryRoot = {
  id: string;
  name: string;
  handle: FileSystemDirectoryHandle;
};

type WorkerHandleEntry = { key: string; handle: FileSystemHandle };

type BuildTreeWorkerResponse = {
  id: number;
  rootId: string;
  items: LocalTreeItem[];
  handles: WorkerHandleEntry[];
  error?: string;
};

const collapsed = ref(false);
const roots = ref<LocalRoot[]>([]);
const rootWatchers = new Map<string, () => void>();
const handleLookup = new Map<string, FileSystemHandle>();

const inlineNewKey = "__inline_new_local__";
const inlineNewShowing = ref(false);
const inlineNewName = ref("");
const inlineNewParentKey = ref<string | null>(null);
const inlineNewRootId = ref<string | null>(null);
const inlineNewMode = ref<"file" | "folder">("file");
const inlineNewRef = ref<HTMLInputElement>();

const renamingKey = ref<string | null>(null);
const renameName = ref("");
const renameItemRef = ref<HTMLInputElement>();

const contextMenuItem = ref<LocalTreeItem | null>(null);
const contextMenuRootId = ref<string | null>(null);
const contextMenuPosition = ref({ x: 0, y: 0 });
const showingContextMenu = ref(false);

const draggingKey = ref<string | null>(null);
const dropTargetKey = ref<string | null>(null);

const pageStore = usePageStore();
const settingsStore = useSettingsStore();
const { openFile } = useOpenFile();
const { showNativeContextMenu } = useNativeContextMenu();

const supportsFileAccess = computed(
  () => typeof (window as any).showDirectoryPicker === "function",
);
const supportsFileObserver = computed(() => hasFileSystemObserver());
const isWeb = computed(() => !isElectron());

const directoryRootsKey = "mw_directory_roots";

const supportedFileTypes: FileType[] = ["markwhen", "markdown", "plaintext"];

const headerTopClass = computed(() =>
  settingsStore.showTabs ? "top-8" : "top-0",
);

const dataIdForKey = (key: string) => encodeURIComponent(key);
const keyFromDataId = (dataId: string) => {
  try {
    return decodeURIComponent(dataId);
  } catch {
    return dataId;
  }
};

const rootIdForKey = (key: string) => key.split("|")[0] || "";
const pathForKey = (key: string) => key.split("|").slice(1).join("|");

const findRootById = (rootId: string | null) =>
  roots.value.find((root) => root.id === rootId) || null;

const findItemByKey = (
  items: LocalTreeItem[],
  key: string,
): LocalTreeItem | null => {
  for (const item of items) {
    if (item.key === key) return item;
    if (item.children) {
      const found = findItemByKey(item.children, key);
      if (found) return found;
    }
  }
  return null;
};

const parentKeyForItem = (item: LocalTreeItem) => {
  const parts = item.relativePath.split("/").filter(Boolean);
  parts.pop();
  const parentPath = parts.join("/");
  return parentPath ? `${item.rootId}|${parentPath}` : null;
};

const getSiblingsForParent = (
  root: LocalRoot | null,
  parentKey: string | null,
): LocalTreeItem[] => {
  if (!root) return [];
  if (!parentKey) return root.items;
  const parent = findItemByKey(root.items, parentKey);
  return parent?.children || [];
};

const inlineNewHasConflict = computed(() => {
  if (!inlineNewShowing.value) return false;
  const trimmed = inlineNewName.value.trim();
  if (!trimmed) return false;
  const root = findRootById(inlineNewRootId.value);
  const siblings = getSiblingsForParent(root, inlineNewParentKey.value);
  return siblings.some((sibling) => sibling.label === trimmed);
});

const renameHasConflict = computed(() => {
  const key = renamingKey.value;
  if (!key) return false;
  const root = findRootById(rootIdForKey(key));
  const item = root ? findItemByKey(root.items, key) : null;
  if (!root || !item) return false;
  const trimmed = renameName.value.trim();
  if (!trimmed || trimmed === item.label) return false;
  const parentKey = parentKeyForItem(item);
  const siblings = getSiblingsForParent(root, parentKey);
  return siblings.some((sibling) => sibling.label === trimmed);
});

const nextRootId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `root-${Math.random().toString(16).slice(2)}`;

const ensureHandlePermission = async (
  handle: FileSystemHandle,
  mode: "read" | "readwrite" = "readwrite",
) => {
  const opts = { mode } as any;
  try {
    const query = (handle as any).queryPermission;
    if (query) {
      const result = await query.call(handle, opts);
      if (result === "granted") {
        return true;
      }
    }
    const request = (handle as any).requestPermission;
    if (request) {
      const result = await request.call(handle, opts);
      return result === "granted";
    }
  } catch (e) {
    console.error("Permission request failed", e);
  }
  return false;
};

const hasHandlePermission = async (
  handle: FileSystemHandle,
  mode: "read" | "readwrite" = "read",
) => {
  const opts = { mode } as any;
  try {
    const query = (handle as any).queryPermission;
    if (query) {
      const result = await query.call(handle, opts);
      return result === "granted";
    }
  } catch (e) {
    console.warn("Permission query failed", e);
  }
  return false;
};

const getDirectoryHandleForPath = async (
  rootHandle: FileSystemDirectoryHandle,
  path: string,
  create = false,
) => {
  const parts = path.split("/").filter(Boolean);
  let current = rootHandle;
  for (const part of parts) {
    current = await current.getDirectoryHandle(part, { create });
  }
  return current;
};

const getParentDirectoryHandle = async (
  rootHandle: FileSystemDirectoryHandle,
  relativePath: string,
) => {
  const parts = relativePath.split("/").filter(Boolean);
  parts.pop();
  const parentPath = parts.join("/");
  return getDirectoryHandleForPath(rootHandle, parentPath, false);
};

const copyFileHandle = async (
  handle: FileSystemFileHandle,
  destDir: FileSystemDirectoryHandle,
  name: string,
) => {
  const file = await handle.getFile();
  const target = await destDir.getFileHandle(name, { create: true });
  const writable = await target.createWritable();
  await writable.write(file);
  await writable.close();
};

const copyDirectoryHandle = async (
  source: FileSystemDirectoryHandle,
  dest: FileSystemDirectoryHandle,
) => {
  for await (const [name, entry] of (source as any).entries()) {
    if ((entry as any).kind === "directory") {
      const nextDest = await dest.getDirectoryHandle(name, { create: true });
      await copyDirectoryHandle(entry as FileSystemDirectoryHandle, nextDest);
    } else {
      await copyFileHandle(entry as FileSystemFileHandle, dest, name);
    }
  }
};

const renameEntry = async (item: LocalTreeItem, nextName: string) => {
  const root = findRootById(item.rootId);
  if (!root) return;
  const allowed = await ensureHandlePermission(root.handle, "readwrite");
  if (!allowed) return;
  const parentHandle = await getParentDirectoryHandle(
    root.handle,
    item.relativePath,
  );
  const handle = handleLookup.get(item.key);
  if (!handle) return;
  const mover = (handle as any).move;
  if (typeof mover === "function") {
    await mover.call(handle, parentHandle, nextName);
    await refreshRoot(root);
    return;
  }

  if (item.kind === "file") {
    await copyFileHandle(
      handle as FileSystemFileHandle,
      parentHandle,
      nextName,
    );
    await parentHandle.removeEntry(item.label);
  } else {
    const newDir = await parentHandle.getDirectoryHandle(nextName, {
      create: true,
    });
    await copyDirectoryHandle(handle as FileSystemDirectoryHandle, newDir);
    await parentHandle.removeEntry(item.label, { recursive: true });
  }
  await refreshRoot(root);
};

const moveEntry = async (
  item: LocalTreeItem,
  targetParentKey: string | null,
) => {
  const root = findRootById(item.rootId);
  if (!root) return;
  const allowed = await ensureHandlePermission(root.handle, "readwrite");
  if (!allowed) return;
  const targetRootId = targetParentKey
    ? rootIdForKey(targetParentKey)
    : item.rootId;
  if (targetRootId !== item.rootId) return;
  const currentParentKey = parentKeyForItem(item);
  if (currentParentKey === targetParentKey || targetParentKey === item.key) {
    return;
  }

  const targetParentPath = targetParentKey ? pathForKey(targetParentKey) : "";
  if (
    item.kind === "directory" &&
    targetParentPath.startsWith(`${item.relativePath}/`)
  ) {
    return;
  }

  const destDir = targetParentPath
    ? await getDirectoryHandleForPath(root.handle, targetParentPath, false)
    : root.handle;
  const handle = handleLookup.get(item.key);
  if (!handle) return;
  const mover = (handle as any).move;
  if (typeof mover === "function") {
    await mover.call(handle, destDir, item.label);
    await refreshRoot(root);
    return;
  }

  const parentHandle = await getParentDirectoryHandle(
    root.handle,
    item.relativePath,
  );
  if (item.kind === "file") {
    await copyFileHandle(handle as FileSystemFileHandle, destDir, item.label);
    await parentHandle.removeEntry(item.label);
  } else {
    const newDir = await destDir.getDirectoryHandle(item.label, {
      create: true,
    });
    await copyDirectoryHandle(handle as FileSystemDirectoryHandle, newDir);
    await parentHandle.removeEntry(item.label, { recursive: true });
  }
  await refreshRoot(root);
};

const deleteEntry = async (item: LocalTreeItem) => {
  const root = findRootById(item.rootId);
  if (!root) return;
  const allowed = await ensureHandlePermission(root.handle, "readwrite");
  if (!allowed) return;
  const parentHandle = await getParentDirectoryHandle(
    root.handle,
    item.relativePath,
  );
  await parentHandle.removeEntry(item.label, {
    recursive: item.kind === "directory",
  });
  await refreshRoot(root);
};

const clearRootHandles = (rootId: string) => {
  for (const key of Array.from(handleLookup.keys())) {
    if (key.startsWith(`${rootId}|`)) {
      handleLookup.delete(key);
    }
  }
};

const collectFileKeysForRoot = (rootId: string) => {
  const keys = new Set<string>();
  for (const [key, handle] of handleLookup.entries()) {
    if (!key.startsWith(`${rootId}|`)) continue;
    if (handle.kind !== "file") continue;
    keys.add(key);
  }
  return keys;
};

let treeWorker: Worker | null = null;
let treeWorkerId = 0;

const buildTree = async (
  dirHandle: FileSystemDirectoryHandle,
  rootId: string,
  parentPath: string = "",
): Promise<LocalTreeItem[]> => {
  const items: LocalTreeItem[] = [];

  try {
    for await (const [name, entryHandle] of (dirHandle as any).entries()) {
      const eh = entryHandle as
        FileSystemFileHandle | FileSystemDirectoryHandle;
      const relativePath = parentPath ? `${parentPath}/${name}` : name;
      const key = `${rootId}|${relativePath}`;
      const kind = eh.kind;

      if (kind === "directory") {
        handleLookup.set(key, entryHandle);
        const children = await buildTree(eh, rootId, relativePath);
        items.push({
          key,
          label: name,
          kind: "directory",
          relativePath,
          rootId,
          children,
        });
      } else {
        handleLookup.set(key, eh);
        const fileType = inferFileType(name);
        if (!supportedFileTypes.includes(fileType)) {
          continue;
        }
        items.push({
          key,
          icon: name.endsWith(".mw")
            ? "i-lucide-notebook"
            : name.endsWith(".md")
              ? "i-lucide-square-m"
              : undefined,
          label: name,
          kind: "file",
          relativePath,
          rootId,
          leaf: true,
          fileType,
        });
      }
    }
  } catch (e) {
    console.error("Failed to read directory", e);
  }

  items.sort((a, b) => {
    if (a.kind === "directory" && b.kind !== "directory") return -1;
    if (b.kind === "directory" && a.kind !== "directory") return 1;
    return a.label.localeCompare(b.label);
  });

  return items;
};

const nameFromRelativePath = (relativePath: string) => {
  const trimmed = relativePath.replace(/\/+/g, "/");
  const parts = trimmed.split("/").filter(Boolean);
  return parts[parts.length - 1] || trimmed;
};

const indexHandleEntries = (
  root: LocalRoot,
  entries: Array<{ key: string; handle: FileSystemHandle }>,
) => {
  for (const entry of entries) {
    if (entry.handle.kind !== "file") continue;
    const relativePath = pathForKey(entry.key);
    const name = nameFromRelativePath(relativePath);
    indexFileHandle({
      key: entry.key,
      name,
      displayName: `${root.name}/${relativePath}`,
      rootId: root.id,
      relativePath,
      handle: entry.handle,
    });
  }
};

const indexRootHandleLookup = (root: LocalRoot) => {
  const entries: Array<{ key: string; handle: FileSystemHandle }> = [];
  for (const [key, handle] of handleLookup.entries()) {
    if (!key.startsWith(`${root.id}|`)) continue;
    entries.push({ key, handle });
  }
  indexHandleEntries(root, entries);
};

const buildTreeWithWorker = async (root: LocalRoot) => {
  if (typeof Worker === "undefined") {
    return {
      items: await buildTree(root.handle, root.id),
      fileKeys: collectFileKeysForRoot(root.id),
    };
  }
  if (!treeWorker) {
    treeWorker = new BuildTreeWorker();
  }
  const worker = treeWorker as Worker;
  const request = () =>
    new Promise<BuildTreeWorkerResponse>((resolve, reject) => {
      const id = ++treeWorkerId;
      const handleMessage = (event: MessageEvent<BuildTreeWorkerResponse>) => {
        const data = event.data;
        if (!data || data.id !== id) return;
        cleanup();
        if (data.error) {
          reject(new Error(data.error));
          return;
        }
        resolve(data);
      };
      const handleError = (event: ErrorEvent) => {
        cleanup();
        reject(event.error || new Error("Tree worker failed"));
      };
      const cleanup = () => {
        worker.removeEventListener("message", handleMessage);
        worker.removeEventListener("error", handleError);
      };
      worker.addEventListener("message", handleMessage);
      worker.addEventListener("error", handleError);
      worker.postMessage({
        id,
        rootId: root.id,
        handle: root.handle,
        supportedFileTypes,
      });
    });

  const result = await request();
  const fileKeys = new Set<string>();
  for (const entry of result.handles || []) {
    handleLookup.set(entry.key, entry.handle);
    if (entry.handle.kind === "file") {
      fileKeys.add(entry.key);
    }
  }
  indexHandleEntries(root, result.handles || []);

  return { items: result.items || [], fileKeys };
};

const updateRoot = (
  rootId: string,
  updater: (current: LocalRoot) => LocalRoot,
) => {
  const index = roots.value.findIndex((lr) => lr.id === rootId);
  if (index === -1) return;
  roots.value.splice(index, 1, updater(roots.value[index]));
};

const setLoading = (root: LocalRoot, loading: boolean = true) => {
  updateRoot(root.id, (current) => ({
    ...current,
    loading,
  }));
};

const refreshRoot = async (root: LocalRoot) => {
  setLoading(root);
  let nextFileKeys = new Set<string>();
  try {
    const allowed = await ensureHandlePermission(root.handle, "read");
    if (!allowed) {
      return;
    }
    clearRootHandles(root.id);
    let nextItems: LocalTreeItem[] = [];
    try {
      const result = await buildTreeWithWorker(root);
      nextItems = result.items;
      nextFileKeys = result.fileKeys;
    } catch (e) {
      console.warn("Tree worker failed, falling back", e);
      nextItems = await buildTree(root.handle, root.id);
      indexRootHandleLookup(root);
      nextFileKeys = collectFileKeysForRoot(root.id);
    }
    updateRoot(root.id, (current) => ({
      ...current,
      items: nextItems,
    }));
    pruneFileSearchRoot(root.id, nextFileKeys);
  } finally {
    setLoading(root, false);
  }
};

const openRoot = async (root: LocalRoot) => {
  if (!root.requiresOpen) {
    return;
  }
  const allowed = await ensureHandlePermission(root.handle, "readwrite");
  if (!allowed) return;
  updateRoot(root.id, (current) => ({
    ...current,
    requiresOpen: false,
  }));
  await refreshRoot(root);
  attachRootWatcher(root);
};

const attachRootWatcher = (root: LocalRoot) => {
  const stop = rootWatchers.get(root.id);
  stop?.();
  if (!supportsFileObserver.value) {
    return;
  }
  const cleanup = observeFileSystemHandle(
    root.handle,
    () => refreshRoot(root),
    {
      recursive: true,
    },
  );
  rootWatchers.set(root.id, cleanup);
};

const addFolder = async () => {
  if (!supportsFileAccess.value) {
    alert(
      "Folder access is only available in Chromium-based browsers or Electron.",
    );
    return;
  }

  try {
    const handle = await (window as any).showDirectoryPicker({
      mode: "readwrite",
    });
    const allowed = await ensureHandlePermission(handle, "readwrite");
    if (!allowed) {
      return;
    }
    const id = nextRootId();
    const root: LocalRoot = {
      id,
      name: handle.name,
      handle,
      items: [],
      expandedKeys: [],
      selected: [],
      loading: false,
      requiresOpen: false,
    };
    roots.value.push(root);
    await persistDirectoryRoots();
    await refreshRoot(root);
    attachRootWatcher(root);
  } catch (e) {
    console.error(e);
  }
};

const removeRoot = (rootId: string) => {
  const index = roots.value.findIndex((r) => r.id === rootId);
  if (index === -1) {
    return;
  }
  rootWatchers.get(rootId)?.();
  rootWatchers.delete(rootId);
  clearRootHandles(rootId);
  clearFileSearchRoot(rootId);
  roots.value.splice(index, 1);
  persistDirectoryRoots();
};

const persistDirectoryRoots = async () => {
  if (typeof indexedDB === "undefined") return;
  try {
    const stored: StoredDirectoryRoot[] = roots.value.map((root) => ({
      id: root.id,
      name: root.name,
      handle: root.handle,
    }));
    await set(directoryRootsKey, stored);
  } catch (e) {
    console.error("Failed to persist directory roots", e);
  }
};

const restoreDirectoryRoots = async () => {
  if (typeof indexedDB === "undefined") return;
  try {
    const stored = await get(directoryRootsKey);
    if (!Array.isArray(stored)) return;
    const restored = stored
      .filter((entry) => entry && entry.handle)
      .map((entry: StoredDirectoryRoot) => ({
        id: entry.id,
        name: entry.name,
        handle: entry.handle,
        items: [],
        expandedKeys: [],
        selected: [],
        loading: false,
        requiresOpen: isWeb.value,
      })) as LocalRoot[];
    if (!restored.length) return;
    roots.value.push(...restored);
    for (const root of restored) {
      if (isWeb.value) continue;
      const allowed = await hasHandlePermission(root.handle, "read");
      if (!allowed) continue;
      root.requiresOpen = false;
      await refreshRoot(root);
      attachRootWatcher(root);
    }
  } catch (e) {
    console.error("Failed to restore directory roots", e);
  }
};

const openItem = async (item: LocalTreeItem) => {
  if (item.kind !== "file") {
    return;
  }
  const handle = handleLookup.get(item.key) as FileSystemFileHandle | undefined;
  if (!handle) {
    return;
  }
  const storage = await FileHandleStorage.fromHandle(handle, item.fileType);
  if (!storage) {
    return;
  }

  const rootName = roots.value.find((r) => r.id === item.rootId)?.name;
  const displayName = rootName
    ? `${rootName}/${item.relativePath}`
    : item.relativePath;

  const pendingPage = new PendingPage(
    displayName,
    {
      type: "fileHandle",
      fileType: storage.fileType,
      loader: async () => ({ ok: storage }),
    },
    undefined,
    {
      documentRef: getOptionalDocumentRefForFile(
        rootName || "",
        item.relativePath,
      ),
    },
  );

  const activePage = pageStore.activePage;
  if (activePage instanceof PendingPage && !activePage.storage) {
    pageStore.replaceActivePage(pendingPage);
  } else {
    pageStore.addOrGoToPage(pendingPage);
  }
};

const startInlineNew = async (
  root: LocalRoot,
  parentKey: string | null,
  mode: "file" | "folder",
) => {
  inlineNewShowing.value = true;
  inlineNewName.value = "";
  inlineNewParentKey.value = parentKey;
  inlineNewRootId.value = root.id;
  inlineNewMode.value = mode;
  await nextTick();
  inlineNewRef.value?.focus();
  inlineNewRef.value?.select();
};

const cancelInlineNew = () => {
  inlineNewShowing.value = false;
  inlineNewName.value = "";
  inlineNewParentKey.value = null;
  inlineNewRootId.value = null;
};

const commitInlineNew = async () => {
  if (!inlineNewShowing.value || inlineNewHasConflict.value) return;
  const name = inlineNewName.value.trim();
  const root = findRootById(inlineNewRootId.value);
  if (!root || !name) {
    cancelInlineNew();
    return;
  }
  if (name.includes("/")) {
    alert("Names cannot include '/'.");
    return;
  }
  if (inlineNewMode.value === "file") {
    const fileType = inferFileType(name);
    if (!supportedFileTypes.includes(fileType)) {
      alert("File type not supported for on-device storage.");
      return;
    }
  }

  const allowed = await ensureHandlePermission(root.handle, "readwrite");
  if (!allowed) return;
  try {
    const parentKey = inlineNewParentKey.value;
    const parentPath = parentKey ? pathForKey(parentKey) : "";
    const parentHandle = await getDirectoryHandleForPath(
      root.handle,
      parentPath,
      false,
    );
    if (inlineNewMode.value === "folder") {
      await parentHandle.getDirectoryHandle(name, { create: true });
    } else {
      const fileHandle = await parentHandle.getFileHandle(name, {
        create: true,
      });
      const writable = await fileHandle.createWritable();
      await writable.close();
    }
    await refreshRoot(root);
    cancelInlineNew();
  } catch (e) {
    console.error("Failed to create item", e);
    alert("Unable to create that item.");
  }
};

const startInlineRename = async (item: LocalTreeItem) => {
  renamingKey.value = item.key;
  renameName.value = item.label;
  await nextTick();
  renameItemRef.value?.focus();
  renameItemRef.value?.select();
};

const cancelInlineRename = () => {
  renamingKey.value = null;
  renameName.value = "";
};

const commitInlineRename = async () => {
  const key = renamingKey.value;
  if (!key || renameHasConflict.value) {
    return;
  }
  const root = findRootById(rootIdForKey(key));
  const item = root ? findItemByKey(root.items, key) : null;
  const trimmed = renameName.value.trim();
  if (!root || !item || !trimmed) {
    cancelInlineRename();
    return;
  }
  if (trimmed === item.label) {
    cancelInlineRename();
    return;
  }
  try {
    await renameEntry(item, trimmed);
  } catch (e) {
    console.error("Rename failed", e);
    alert("Unable to rename.");
  } finally {
    cancelInlineRename();
  }
};

const decorateItemsForRoot = (root: LocalRoot): LocalTreeItem[] => {
  const mapWithSlots = (items: LocalTreeItem[]): LocalTreeItem[] =>
    items.map((item) => {
      const mapped: LocalTreeItem = { ...item };
      const baseClass = `[data-item-id=${dataIdForKey(item.key)}]`;
      mapped.class = [baseClass, item.class].filter(Boolean).join(" ");
      if (item.key === renamingKey.value) {
        mapped.slot = "inline-rename";
      }
      if (item.children) {
        mapped.children = mapWithSlots(item.children);
      }
      return mapped;
    });

  const base = mapWithSlots(root.items);

  if (!inlineNewShowing.value || inlineNewRootId.value !== root.id) {
    return base;
  }

  const draftItem: LocalTreeItem = {
    key: inlineNewKey,
    label:
      inlineNewName.value ||
      (inlineNewMode.value === "folder" ? "New folder" : "New file"),
    kind: inlineNewMode.value === "folder" ? "directory" : "file",
    relativePath: "",
    rootId: root.id,
    leaf: inlineNewMode.value !== "folder",
    slot: "inline-new",
    class: `[data-item-id=${dataIdForKey(inlineNewKey)}]`,
  };

  if (!inlineNewParentKey.value) {
    return [draftItem, ...base];
  }

  const attachDraft = (nodes: LocalTreeItem[]): boolean => {
    for (const node of nodes) {
      if (node.key === inlineNewParentKey.value) {
        node.children = node.children || [];
        node.children.unshift(draftItem);
        return true;
      }
      if (node.children && attachDraft(node.children)) {
        return true;
      }
    }
    return false;
  };

  const attached = attachDraft(base);
  if (attached) {
    return base;
  }
  return [draftItem, ...base];
};

const extractItemId = (el: HTMLElement | null) => {
  if (!el) return null;
  const match = Array.from(el.classList).find((c) =>
    c.startsWith("[data-item-id="),
  );
  return match ? keyFromDataId(match.slice(14, -1)) : null;
};

const getClickedItem = (event: MouseEvent) => {
  let el = event.target as HTMLElement | null;
  while (el && el.tagName !== "UL") {
    const dataId = extractItemId(el);
    if (dataId) {
      const rootId = rootIdForKey(dataId);
      const root = findRootById(rootId);
      if (!root) return null;
      return findItemByKey(root.items, dataId);
    }
    el = el.parentElement;
  }
  return null;
};

const ensureDraggableForEventTarget = (target: EventTarget | null) => {
  let el = target as HTMLElement | null;
  while (el && el?.nodeName !== "UL") {
    const id = extractItemId(el);
    if (!id) {
      el = el.parentElement;
      continue;
    }
    const root = findRootById(rootIdForKey(id));
    const item = root ? findItemByKey(root.items, id) : null;
    if (!item || item.key === inlineNewKey || item.key === renamingKey.value) {
      el = el.parentElement;
      continue;
    }
    el.dataset.itemId = id;
    el.setAttribute("draggable", "true");
    return;
  }
};

const resetDragState = () => {
  draggingKey.value = null;
  dropTargetKey.value = null;
};

const handleDragStart = (event: DragEvent) => {
  ensureDraggableForEventTarget(event.target);
  const id = extractItemId(event.target as HTMLElement | null);
  if (!id) return;
  const root = findRootById(rootIdForKey(id));
  const item = root ? findItemByKey(root.items, id) : null;
  if (!item || item.key === inlineNewKey || item.key === renamingKey.value) {
    return;
  }
  draggingKey.value = item.key;
  event.dataTransfer?.setData("text/plain", item.key);
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
  }
};

const handleDragOver = (event: DragEvent) => {
  ensureDraggableForEventTarget(event.target);
  const sourceKey = draggingKey.value;
  if (!sourceKey) return;
  const target = getClickedItem(event as any);
  const parent = target
    ? target.kind === "directory"
      ? target.key
      : parentKeyForItem(target)
    : null;
  if (parent === null || parent !== sourceKey) {
    dropTargetKey.value = parent;
  }
  event.preventDefault();
};

const handleDrop = async (event: DragEvent) => {
  const sourceKey = draggingKey.value;
  if (!sourceKey) return;
  event.preventDefault();
  const sourceRoot = findRootById(rootIdForKey(sourceKey));
  const sourceItem = sourceRoot
    ? findItemByKey(sourceRoot.items, sourceKey)
    : null;
  if (!sourceItem) {
    resetDragState();
    return;
  }
  const target = getClickedItem(event as any);
  const parent = target
    ? target.kind === "directory"
      ? target.key
      : parentKeyForItem(target)
    : dropTargetKey.value;
  await moveEntry(sourceItem, parent || null);
  resetDragState();
};

const handleDragEnd = () => {
  resetDragState();
};

const handlePointerDown = (event: PointerEvent) => {
  ensureDraggableForEventTarget(event.target);
};

const openContextMenu = (event: MouseEvent, item: LocalTreeItem | null) => {
  contextMenuItem.value = item;
  contextMenuRootId.value = item?.rootId || null;

  if (
    showNativeContextMenu(event, [
      { label: "New file", action: () => startInlineNewFromMenu("file") },
      { label: "New folder", action: () => startInlineNewFromMenu("folder") },
      { label: "", type: "separator" },
      {
        label: "Rename",
        enabled: !!item,
        action: startInlineRenameFromMenu,
      },
      {
        label: "Open",
        enabled: item?.kind === "file",
        action: openFromMenu,
      },
      { label: "", type: "separator" },
      {
        label: "Delete",
        enabled: !!item,
        action: deleteFromMenu,
      },
    ])
  ) {
    return;
  }

  contextMenuPosition.value = { x: event.clientX, y: event.clientY };
  showingContextMenu.value = true;
};

const openRootContextMenu = (event: MouseEvent, root: LocalRoot) => {
  contextMenuItem.value = null;
  contextMenuRootId.value = root.id;

  if (
    showNativeContextMenu(event, [
      { label: "New file", action: () => startInlineNewFromMenu("file") },
      { label: "New folder", action: () => startInlineNewFromMenu("folder") },
    ])
  ) {
    return;
  }

  contextMenuPosition.value = { x: event.clientX, y: event.clientY };
  showingContextMenu.value = true;
};

const startInlineNewFromMenu = async (mode: "file" | "folder") => {
  const root = findRootById(contextMenuRootId.value);
  if (!root) return;
  const item = contextMenuItem.value;
  const parentKey = item
    ? item.kind === "directory"
      ? item.key
      : parentKeyForItem(item)
    : null;
  await startInlineNew(root, parentKey, mode);
  showingContextMenu.value = false;
};

const startInlineRenameFromMenu = async () => {
  if (contextMenuItem.value) {
    await startInlineRename(contextMenuItem.value);
  }
  showingContextMenu.value = false;
};

const deleteFromMenu = async () => {
  const item = contextMenuItem.value;
  showingContextMenu.value = false;
  if (!item) return;
  await deleteEntry(item);
};

const openFromMenu = async () => {
  const item = contextMenuItem.value;
  showingContextMenu.value = false;
  if (!item || item.kind !== "file") return;
  await openItem(item);
};

const handleContextMenu = (event: MouseEvent) => {
  const item = getClickedItem(event);
  if (!item) return;
  if (item.key === inlineNewKey || item.key === renamingKey.value) {
    return;
  }
  openContextMenu(event, item);
};

const onSelect = async (
  root: LocalRoot,
  e: TreeItemSelectEvent<LocalTreeItem>,
) => {
  const item = e.detail.value as LocalTreeItem | undefined;
  if (
    !item ||
    item.kind === "directory" ||
    item.key === inlineNewKey ||
    item.key === renamingKey.value ||
    item.slot
  ) {
    return;
  }
  await openItem(item);
};

onBeforeUnmount(() => {
  rootWatchers.forEach((stop) => stop());
  rootWatchers.clear();
  handleLookup.clear();
  treeWorker?.terminate();
  treeWorker = null;
});

onMounted(() => {
  restoreDirectoryRoots();
});
</script>

<template>
  <StorageHeader
    :class="[headerTopClass, 'z-1']"
    @click="collapsed = !collapsed"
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
      class="h-4 w-4 ml-0.5 mr-2"
    >
      <path d="m9 18 6-6-6-6" v-show="collapsed" />
      <path d="m6 9 6 6 6-6" v-show="!collapsed" />
    </svg>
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
      class="h-3 w-3 mr-1"
    >
      <path
        d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z"
      />
      <path d="M20.054 15.987H3.946" />
    </svg>
    <span class="text-xs">FILES</span>
    <div class="ml-auto group-hover:flex flex-row gap-1 hidden">
      <UTooltip text="Open file" arrow>
        <button
          class="p-1 dark:hover:bg-zinc-800 hover:bg-zinc-200 rounded-sm"
          @click.prevent.stop="openFile"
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
            class="w-3 h-3"
          >
            <path
              d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"
            />
            <path d="M14 2v5a1 1 0 0 0 1 1h5" />
          </svg>
        </button>
      </UTooltip>
      <UTooltip text="Add folder" arrow>
        <button
          class="p-1 dark:hover:bg-zinc-800 hover:bg-zinc-200 rounded-sm"
          @click.prevent.stop="addFolder"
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
            <path
              d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"
            />
          </svg>
        </button>
      </UTooltip>
      <SidebarContextMenu></SidebarContextMenu>
    </div>
  </StorageHeader>
  <div v-show="!collapsed" class="flex flex-col gap-3 mt-1">
    <div
      v-if="!roots.length"
      class="px-4 text-sm dark:text-zinc-400 text-zinc-500"
    >
      Open a <button class="underline" @click="openFile">file</button> or
      <button class="underline" @click="addFolder">folder</button>
    </div>
    <FileRoot
      v-for="root in roots"
      :is-alone="roots.length === 1"
      :key="root.id"
      :root="root"
      :items="decorateItemsForRoot(root)"
      :supports-file-observer="supportsFileObserver"
      :tree-ui="treeUi"
      :show-open-only="root.requiresOpen"
      @update:selected="(value) => (root.selected = value)"
      @update:expanded="(value) => (root.expandedKeys = value)"
      @refresh="refreshRoot(root)"
      @remove="removeRoot(root.id)"
      @open="openRoot(root)"
      @root-contextmenu="openRootContextMenu($event, root)"
      @contextmenu="handleContextMenu"
      @select="(e: TreeItemSelectEvent<LocalTreeItem>) => onSelect(root, e)"
      @dragstart="handleDragStart"
      @dragover="handleDragOver"
      @drop="handleDrop"
      @dragend="handleDragEnd"
      @pointerdown="handlePointerDown"
    >
      <template #inline-new-wrapper="{ ui }">
        <InlineEditItem
          ref="inlineNewRef"
          :ui="ui"
          v-model="inlineNewName"
          :placeholder="
            inlineNewMode === 'folder' ? 'New folder name' : 'New file name'
          "
          :error="inlineNewHasConflict"
          @commit="commitInlineNew"
          @cancel="cancelInlineNew"
          @keydown.stop
        />
      </template>
      <template #inline-rename-wrapper="{ item, ui }">
        <InlineEditItem
          ref="renameItemRef"
          :ui="ui"
          v-model="renameName"
          :placeholder="item.label"
          :error="renameHasConflict"
          @commit="commitInlineRename"
          @cancel="cancelInlineRename"
          @keydown.stop
        />
      </template>
    </FileRoot>
  </div>
  <div class="mb-8" v-show="!collapsed"></div>
  <ContextMenu :position="contextMenuPosition" v-model="showingContextMenu">
    <MenuOption @click.stop="startInlineNewFromMenu('file')"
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
        class="h-4 w-4"
      >
        <path
          d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"
        />
        <path d="M14 2v5a1 1 0 0 0 1 1h5" />
      </svg>
      New file</MenuOption
    >
    <MenuOption @click.stop="startInlineNewFromMenu('folder')"
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="h-4 w-4"
      >
        <path d="M3 7h5l2 2h11v8a2 2 0 0 1-2 2H3z" />
        <path d="M3 7a2 2 0 0 1 2-2h3l2 2h11" />
      </svg>
      New folder</MenuOption
    >
    <MenuSpacer></MenuSpacer>
    <MenuOption v-if="contextMenuItem" @click.stop="startInlineRenameFromMenu"
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="h-4 w-4"
      >
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
      Rename</MenuOption
    >
    <MenuOption
      v-if="contextMenuItem && contextMenuItem.kind === 'file'"
      @click.stop="openFromMenu"
      ><div class="h-4 w-4"></div>
      Open</MenuOption
    >
    <MenuSpacer></MenuSpacer>
    <MenuOption v-if="contextMenuItem" @click.stop="deleteFromMenu"
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        class="h-4 w-4"
        width="40"
        height="40"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
        <path d="M4 7h16"></path>
        <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"></path>
        <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"></path>
        <path d="M10 12l4 4m0 -4l-4 4"></path>
      </svg>
      Delete</MenuOption
    >
  </ContextMenu>
</template>

<style scoped></style>
