import {
  Decoration,
  EditorView,
  WidgetType,
  type DecorationSet,
} from "@codemirror/view";
import { createApp } from "vue";
import { pinia } from "@/App/pinia";
import QuickCreate from "../QuickCreate.vue";
import {
  EditorState,
  RangeSet,
  StateField,
  Transaction,
  type Extension,
} from "@codemirror/state";
import { usePage } from "@/Pages/composables/usePage";

export class QuickCreateWidget extends WidgetType {
  eq(other: QuickCreateWidget): boolean {
    // there should only be one
    return true;
  }

  toDOM(view: EditorView): HTMLElement {
    const app = createApp(QuickCreate);
    const div = document.createElement("div");
    app.use(pinia);
    app.mount(div);
    return div;
  }

  ignoreEvent(event: Event): boolean {
    return true;
  }
}

const quickCreateWidget = () =>
  Decoration.widget({
    widget: new QuickCreateWidget(),
    side: 1,
    block: true,
  });

export const quickCreate = (): Extension => {
  const { codeMirror } = usePage()

  const decorate = (state: EditorState) => {
    return RangeSet.of(
      quickCreateWidget().range(
        state.doc.lineAt(codeMirror.currentText().length).to
      )
    );
  };

  const imagesField = StateField.define<DecorationSet>({
    create(state: EditorState) {
      return decorate(state);
    },
    update(eventMeta: DecorationSet, transaction: Transaction) {
      if (transaction.docChanged) {
        return decorate(transaction.state);
      }
      return eventMeta.map(transaction.changes);
    },
    provide(field: StateField<DecorationSet>) {
      return EditorView.decorations.from(field);
    },
  });

  return [imagesField];
};
