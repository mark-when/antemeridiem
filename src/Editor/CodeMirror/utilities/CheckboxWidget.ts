import { EditorView, WidgetType } from "@codemirror/view";

export class CheckboxWidget extends WidgetType {
  constructor(readonly checked: boolean) {
    super();
  }

  eq(w: CheckboxWidget): boolean {
    return w.checked === this.checked;
  }

  toDOM(_: EditorView): HTMLElement {
    const wrap = document.createElement("span");
    wrap.setAttribute("aria-hidden", "true");
    wrap.className = "cm-checkboxWidgetWrapper";
    const div = wrap.appendChild(document.createElement("div"));
    div.style.height = "9px";
    const checkbox = wrap.appendChild(document.createElement("input"));
    checkbox.className = "cm-checkbox";
    checkbox.type = "checkbox";
    checkbox.checked = this.checked;
    return wrap;
  }

  ignoreEvent(_: Event): boolean {
    return false;
  }
}
