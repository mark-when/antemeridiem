import { EditorView, ViewPlugin, WidgetType } from "@codemirror/view";
import {
  getIndexedFileByDisplayName,
  listIndexedFiles,
} from "@/Search/useFileSearch";
import { openFileByKey } from "@/Search/openFile";

const linkSvg = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="height: 1ch; width: 1ch; min-height: 12px; min-width: 12px; color: var(--mw-syntax-link, #2563eb);" class="cm-link-icon">
<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14">
</path>
</svg>`;

export class LinkIconWidget extends WidgetType {
  constructor(
    readonly url: string = "",
    readonly wikiKind?: "local" | "cloud",
    readonly wikiTarget?: string,
  ) {
    super();
  }

  eq(other: WidgetType) {
    return (
      other instanceof LinkIconWidget &&
      other.url === this.url &&
      other.wikiKind === this.wikiKind &&
      other.wikiTarget === this.wikiTarget
    );
  }

  toDOM(): HTMLElement {
    const anchor = document.createElement("a");
    if (this.wikiKind && this.wikiTarget) {
      anchor.dataset.wikiKind = this.wikiKind;
      anchor.dataset.wikiTarget = this.wikiTarget;
    }
    if (this.url) {
      anchor.href = this.url;
      anchor.target = "_blank";
    } else {
      anchor.href = "#";
      anchor.addEventListener("click", (event) => event.preventDefault());
    }
    anchor.innerHTML = linkSvg;
    anchor.style.display = "inline-block";
    anchor.style.marginBottom = "-1px";
    anchor.style.marginLeft = "1px";
    return anchor;
  }
}

export const resolveWikiHref = (target: string) => {
  const trimmed = target.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("@")) {
    const cloudTarget = trimmed.slice(1).trim();
    if (!cloudTarget) return "";
    return cloudTarget.startsWith("/") ? cloudTarget : `/${cloudTarget}`;
  }
  return "";
};

export const wikiMetaFromTarget = (target: string) => {
  const href = resolveWikiHref(target);
  const cleanedTarget = target.split("#")[0]?.trim() || "";
  const wikiKind: "cloud" | "local" | undefined = href
    ? "cloud"
    : cleanedTarget
      ? "local"
      : undefined;
  const wikiTarget = wikiKind === "local" ? cleanedTarget : href;
  return { href, wikiKind, wikiTarget };
};

const openLocalWikiTarget = async (target: string) => {
  const normalized = target.replace(/^\/+/, "").trim();
  if (!normalized) return;
  let meta = getIndexedFileByDisplayName(normalized);
  if (!meta) {
    const matches = listIndexedFiles().filter(
      (entry) => entry.name === normalized,
    );
    if (matches.length === 1) {
      meta = matches[0];
    }
  }
  if (!meta) return;
  await openFileByKey(meta.key, meta.displayName);
};

export const createWikiLinkClickHandler = () =>
  ViewPlugin.fromClass(
    class {
      constructor(readonly view: EditorView) {}
    },
    {
      eventHandlers: {
        click(event: MouseEvent) {
          const target = event.target as HTMLElement | null;
          if (!target) return false;
          const candidates = [
            target,
            target.parentElement,
            target.parentElement?.parentElement,
          ];
          for (const el of candidates) {
            if (!el) continue;
            if (el.dataset?.wikiKind === "local" && el.dataset?.wikiTarget) {
              event.preventDefault();
              openLocalWikiTarget(el.dataset.wikiTarget);
              return true;
            }
          }
          return false;
        },
      },
    },
  );
