import commandRunner from "@/Commands/commandRunner.worker.ts?worker";
import { toRaw } from "vue";
import type { useMarkwhen } from "@/Markwhen/useMarkwhen";
import type { useCodeMirror } from "@/Editor/CodeMirror/composables/useCodeMirror";
import { EditorSelection, type TransactionSpec } from "@codemirror/state";

export const useCommandRunner = (
  mw: ReturnType<typeof useMarkwhen>,
  codeMirror: ReturnType<typeof useCodeMirror>
) => {
  const runCommand = (scriptText: string) => {
    const startTime = Date.now();
    const runner = new commandRunner();
    runner.onmessage = (message) => {
      const result = message.data;
      if (typeof result === "string") {
        codeMirror.editorView.value?.dispatch({
          changes: {
            insert: result,
            from: 0,
            to: scriptText.length,
          },
        });
      } else if (result) {
        const toDispatch = {} as TransactionSpec;
        if (Array.isArray(result.effects)) {
          toDispatch.effects = result.effects;
        }
        if (!!result.selection) {
          if (
            typeof result.selection.anchor !== "undefined" ||
            typeof result.selection.head !== "undefined"
          ) {
            toDispatch.selection = result.selection;
          } else {
            try {
              toDispatch.selection = EditorSelection.fromJSON(result.selection);
            } catch (e) {
              console.error(e);
            }
          }
        }
        if (Array.isArray(result.changes)) {
          toDispatch.changes = result.changes;
        }
        codeMirror.editorView.value?.dispatch(toDispatch);
        const elapsed = Date.now() - startTime;
        console.log("Command took", elapsed, "ms.");
        runner.terminate();
      }
    };
    runner.postMessage({
      context: {
        text: codeMirror.editorView.value?.state.sliceDoc(),
        markwhen: toRaw(mw.markwhen.value),
        editor: {
          selections: codeMirror.editorView.value?.state.selection.toJSON(),
        },
      },
      scriptText,
    });

    setTimeout(() => {
      runner.terminate();
    }, 10000);
  };

  return {
    runCommand,
  };
};
