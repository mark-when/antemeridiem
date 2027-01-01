import { EditorView, WidgetType } from "@codemirror/view";

export class ImportEnabledWidget extends WidgetType {
  constructor(readonly enabled: boolean, readonly path: string) {
    super();
  }

  eq(w: ImportWidget): boolean {
    return w.enabled === this.enabled && w.path === this.path;
  }

  toDOM(_: EditorView): HTMLElement {
    const wrap = document.createElement("span");
    wrap.setAttribute("aria-hidden", "true");
    wrap.className = "cm-checkboxWidgetWrapper cm-importEnabledCheckbox";
    const div = wrap.appendChild(document.createElement("div"));
    div.style.height = "10px";
    const checkbox = wrap.appendChild(document.createElement("input"));
    checkbox.className = "cm-checkbox";
    checkbox.type = "checkbox";
    checkbox.checked = this.enabled;
    checkbox.dataset.path = this.path;
    return wrap;
  }

  ignoreEvent(_: Event): boolean {
    return false;
  }
}

export class LoadingWidget extends WidgetType {
  constructor() {
    super();
  }

  eq(w: LoadingWidget): boolean {
    return true;
  }

  toDOM(_: EditorView): HTMLElement {
    const wrap = document.createElement("span");
    wrap.setAttribute("aria-hidden", "true");
    wrap.className = "cm-checkboxWidgetWrapper cm-importCheckbox";
    const div = wrap.appendChild(document.createElement("div"));
    div.style.height = "10px";
    div.style.width = "10px";
    div.innerHTML = `<svg
    class="animate-spin"
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
  >
    <circle
      class="opacity-25"
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      stroke-width="4"
    ></circle>
    <path
      class="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
    ></path>
  </svg>`;
    return wrap;
  }

  ignoreEvent(_: Event): boolean {
    return true;
  }
}

export class ImportWidget extends WidgetType {
  constructor(
    readonly path: string,
    readonly enabled: boolean,
    readonly loadState: "loading" | "loaded" | "error"
  ) {
    super();
  }

  eq(w: ImportWidget): boolean {
    return (
      w.path === this.path &&
      w.enabled === this.enabled &&
      w.loadState === this.loadState
    );
  }

  toDOM(_: EditorView): HTMLElement {
    const wrap = document.createElement("span");
    wrap.setAttribute("aria-hidden", "true");
    wrap.className = "cm-importStatus cm-importError";
    const div = wrap.appendChild(document.createElement("div"));
    div.style.height = "10px";
    div.style.width = "10px";
    div.dataset.path = this.path;
    div.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="w-full h-full" width="40" height="40" viewBox="0 0 24 24" stroke="var(--mw-status-error, #dc2626)" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
    <path d="M18 6l-12 12" stroke-width="4"></path>
    <path d="M6 6l12 12" stroke-width="4"></path>
 </svg>`;
    return wrap;
  }

  ignoreEvent(_: Event): boolean {
    return false;
  }
}

export class OpenImportWidget extends WidgetType {
  constructor(readonly path: string) {
    super();
  }

  eq(o: OpenImportWidget): boolean {
    return this.path === o.path;
  }

  toDOM(_: EditorView): HTMLElement {
    const wrap = document.createElement("button");
    wrap.setAttribute("aria-hidden", "true");
    wrap.className = "cm-openImportWidget";
    wrap.style.height = "10px";
    wrap.style.width = "10px";
    wrap.dataset.path = this.path;
    wrap.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="h-full w-full" width="40" height="40" viewBox="4 4 16 16" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
    <path d="M16 12l-4 -4"></path>
    <path d="M16 12h-8"></path>
    <path d="M12 16l4 -4"></path>
 </svg>`;
    return wrap;
  }

  ignoreEvent(_: Event): boolean {
    return false;
  }
}
