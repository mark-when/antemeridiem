import { inferFileType, type FileType } from "@/Storage/Storager";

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
};

type BuildTreeRequest = {
  id: number;
  rootId: string;
  handle: FileSystemDirectoryHandle;
  supportedFileTypes: FileType[];
};

type BuildTreeResponse = {
  id: number;
  rootId: string;
  items: LocalTreeItem[];
  handles: Array<{ key: string; handle: FileSystemHandle }>;
  error?: string;
};

const readDirectory = async (
  dirHandle: FileSystemDirectoryHandle,
  rootId: string,
  supportedFileTypes: FileType[],
  parentPath: string,
): Promise<{
  items: LocalTreeItem[];
  handles: Array<{ key: string; handle: FileSystemHandle }>;
}> => {
  const items: LocalTreeItem[] = [];
  const handles: Array<{ key: string; handle: FileSystemHandle }> = [];

  try {
    for await (const [name, entryHandle] of (dirHandle as any).entries()) {
      const eh = entryHandle as
        | FileSystemFileHandle
        | FileSystemDirectoryHandle;
      const relativePath = parentPath ? `${parentPath}/${name}` : name;
      const key = `${rootId}|${relativePath}`;
      const kind = eh.kind;

      handles.push({ key, handle: eh });

      if (kind === "directory") {
        const nested = await readDirectory(
          eh as FileSystemDirectoryHandle,
          rootId,
          supportedFileTypes,
          relativePath,
        );
        items.push({
          key,
          label: name,
          kind: "directory",
          relativePath,
          rootId,
          children: nested.items,
        });
        handles.push(...nested.handles);
      } else {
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

  return { items, handles };
};

self.onmessage = async (event: MessageEvent<BuildTreeRequest>) => {
  const { id, rootId, handle, supportedFileTypes } = event.data;
  try {
    const result = await readDirectory(handle, rootId, supportedFileTypes, "");
    const response: BuildTreeResponse = {
      id,
      rootId,
      items: result.items,
      handles: result.handles,
    };
    self.postMessage(response);
  } catch (e: any) {
    const response: BuildTreeResponse = {
      id,
      rootId,
      items: [],
      handles: [],
      error: e?.message || "Failed to build tree",
    };
    self.postMessage(response);
  }
};
