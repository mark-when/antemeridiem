import type { useImports } from "@/Pages/composables/useImports";
import { StateEffect } from "@codemirror/state";
import {
  Decoration,
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  type PluginValue,
  type ViewUpdate,
} from "@codemirror/view";
import { watch, reactive, unref } from "vue";
import {
  ImportEnabledWidget,
  ImportWidget,
  LoadingWidget,
  OpenImportWidget,
} from "../utilities/ImportWidget";
import { normalizePath } from "@/utilities/normalizePath";
import { usePageStore } from "@/Pages/pageStore";
import { PendingPage } from "@/Pages/src/Page";
import { cloudLoader } from "@/Pages/src/cloudLoader";

export const importEffect = StateEffect.define();
const importEventMark = Decoration.mark({
  class: "cm-import cm-importEnabled",
  inclusiveStart: true,
  inclusive: true,
});

const importDisabledEventMark = Decoration.mark({
  class: "cm-import cm-importDisabled",
  inclusiveStart: true,
  inclusive: true,
});

export const useImportsExtension = (
  imports: ReturnType<typeof useImports>["imports"]
) => {
  const decorationsFromImports = (document: string) => {
    const paths = Object.keys(imports);
    const startingIndex = document.indexOf("import:") + 7;
    const set = [];
    for (const path of paths) {
      const imported = imports[path];
      const i = document.indexOf(path + "\n", startingIndex);
      set.push(
        Decoration.widget({
          widget: new ImportEnabledWidget(imported.enabled, path),
          side: -1,
        }).range(i)
      );
      if (imported.fetch.isFetching) {
        set.push(
          Decoration.widget({
            widget: new LoadingWidget(),
            side: 1,
          }).range(i + path.length)
        );
      } else if (imported.fetch.error) {
        set.push(
          Decoration.widget({
            widget: new ImportWidget(path, imported.enabled, "error"),
            side: 1,
          }).range(i + path.length)
        );
      } else {
        let status = "error" as "error" | "loading" | "loaded";
        let statusCode = unref(imported.fetch.statusCode) || 400;
        statusCode = unref(imported.fetch.response)?.redirected
          ? 302
          : statusCode;
        if (statusCode >= 200 && statusCode < 300) {
          status = "loaded";
        }
        set.push(
          Decoration.widget({
            widget:
              status === "loaded"
                ? new OpenImportWidget(path)
                : new ImportWidget(path, imported.enabled, "error"),
            side: 1,
          }).range(i + path.length)
        );
      }
      set.push(
        Decoration.mark(
          imported.enabled ? importEventMark : importDisabledEventMark
        ).range(i, i + path.length + 1)
      );
    }
    return Decoration.set(set.sort((a, b) => a.from - b.from));
  };

  class ImportPlugin implements PluginValue {
    decos: DecorationSet;

    constructor(view: EditorView) {
      this.decos = Decoration.none;

      watch(reactive(imports), (i) => {
        view.dispatch({ effects: importEffect.of(null) });
      });
    }

    update(update: ViewUpdate): void {
      if (update.docChanged) {
        this.decos = this.decos.map(update.changes);
      } else {
        for (const tr of update.transactions) {
          for (const effect of tr.effects) {
            if (effect.is(importEffect)) {
              this.decos = decorationsFromImports(update.state.sliceDoc());
            }
          }
        }
      }
    }
  }

  return ViewPlugin.fromClass(ImportPlugin, {
    decorations: (p) => {
      return p.decos;
    },
    eventHandlers: {
      click(event: MouseEvent, view: EditorView) {
        let target = event.target as HTMLInputElement;
        if (
          target.parentElement?.classList.contains("cm-importEnabledCheckbox")
        ) {
          const widgetIndex = view.posAtDOM(target);
          const line = view.lineBlockAt(widgetIndex);
          const path = view.state.sliceDoc(
            widgetIndex,
            line.from + line.length
          );
          imports[normalizePath(path)].enabled = target.checked;
          return true;
        } else {
          const poss = [
            target.parentElement,
            target.parentElement?.parentElement,
          ];
          for (const p of poss) {
            if (
              p &&
              p.classList.contains("cm-openImportWidget") &&
              p.dataset.path
            ) {
              const pageStore = usePageStore();
              const path = p.dataset.path;
              pageStore.addOrGoToPage(
                new PendingPage("/" + path, {
                  type: "collab",
                  loader: cloudLoader(path),
                })
              );
              return true;
            }
          }
        }
        return false;
      },
    },
  });
};
