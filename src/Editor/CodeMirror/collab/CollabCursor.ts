import { EditorView, WidgetType } from "@codemirror/view";
import type { CollabUser } from "./collabUser";

export class CollabCursor extends WidgetType {
  constructor(readonly collabUser: CollabUser, readonly hovering: boolean) {
    super();
  }

  eq(widget: CollabCursor): boolean {
    return (
      this.collabUser.color === widget.collabUser.color &&
      this.collabUser.name === widget.collabUser.name &&
      this.collabUser.last === widget.collabUser.last &&
      this.hovering === widget.hovering
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const wrap = document.createElement("span");
    wrap.setAttribute("aria-hidden", "true");
    wrap.className = "cm-collabCursor";
    const inner = wrap.appendChild(document.createElement("div"));
    inner.className = "cm-collabCursor-inner";
    inner.style.backgroundColor = `rgb(${this.collabUser.color})`;
    const top = wrap.appendChild(document.createElement("div"));
    top.className = "cm-collabCursor-top rounded-sm";
    top.style.backgroundColor = `rgba(${this.collabUser.color}, 0.9)`;
    if (this.hovering) {
      const displayName = wrap.appendChild(document.createElement("div"));
      displayName.className = "cm-collabCursor-displayName";
      const innerDisplayname = displayName.appendChild(
        document.createElement("div")
      );
      innerDisplayname.className = "cm-collabCursor-innerDisplayName";
      innerDisplayname.innerText = this.collabUser.name;
      innerDisplayname.style.backgroundColor = `rgba(${this.collabUser.color}, 0.5)`;
      displayName.style.borderColor = `rgb(${this.collabUser.color})`;
      this.addData(displayName, "u", JSON.stringify(this.collabUser));
    }
    [wrap, inner, top].forEach((e) => {
      this.addData(e, "u", JSON.stringify(this.collabUser));
    });
    return wrap;
  }

  addData(e: HTMLElement, k: string, v: string | number) {
    e.dataset[k] = "" + v;
  }

  ignoreEvent(event: Event): boolean {
    return event.type === "click";
  }
}
