<script setup lang="ts">
import Dialog from "@/Dialog/Dialog.vue";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, tooltips } from "@codemirror/view";
import {
  computed,
  nextTick,
  watch,
  ref,
  onMounted,
  shallowRef,
  markRaw,
} from "vue";
import { javascript, javascriptLanguage } from "@codemirror/lang-javascript";
import {
  bracketMatching,
  codeFolding,
  foldGutter,
  syntaxHighlighting,
} from "@codemirror/language";
import { defaultKeymap, history, indentWithTab } from "@codemirror/commands";
import { classHighlighter } from "@lezer/highlight";
import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  completeFromList,
  type Completion,
} from "@codemirror/autocomplete";
import { usePageStore } from "@/Pages/pageStore";
import DialogSecondaryButton from "@/Dialog/DialogSecondaryButton.vue";
import { useSettingsStore } from "@/Settings/settingsStore";
import OverflowShadowContainer from "@/Storage/OverflowShadowContainer.vue";
import DialogPrimaryButton from "@/Dialog/DialogPrimaryButton.vue";

const props = defineProps<{
  modelValue: boolean;
  commandName?: string;
}>();

const emits = defineEmits<{
  (event: "update:modelValue", visible: boolean): void;
}>();

const keyInput = ref<HTMLInputElement>();
const commandNameRef = ref<string>(props.commandName || "");
const commandScript = ref<string>("");
const cm = shallowRef<EditorView>();

const pageStore = usePageStore();
const appSettingsStore = useSettingsStore();
const editorFontSize = computed(() => appSettingsStore.editorFontSize + "pt");

const dialogShowing = computed({
  get() {
    return props.modelValue;
  },
  set(v) {
    emits("update:modelValue", v);
  },
});

watch(dialogShowing, (showing) => {
  if (showing) {
    reset();
    nextTick(() => {
      keyInput.value?.focus();
    });
  }
});

const reset = () => {
  commandNameRef.value = props.commandName || "";
  const fromSettings =
    (props.commandName && appSettingsStore.commands[props.commandName]) || {};
  const scriptText = (fromSettings.scriptText as string) || "";
  cm.value?.dispatch({
    changes: {
      insert: scriptText,
      from: 0,
      to: cm.value.state.sliceDoc().length,
    },
  });
};

const save = () => {
  if (!commandNameRef.value || !commandScript.value) {
    return;
  }
  setTimeout(() => {
    saveButtonText.value = "Save";
  }, 3000);
  saveButtonText.value = "Saved";
  const { [props.commandName!]: toRemove, ...sansOld } =
    appSettingsStore.commands;
  appSettingsStore.commands = {
    ...sansOld,
    [commandNameRef.value]: {
      scriptText: commandScript.value,
    },
  };
};

const saveButtonText = ref("Save");
const codeMirrorContainer = ref();

const getCompletions = (): Completion[] => {
  const addCtxProperty = (options: Array<any>, obj: any, label: string) => {
    if (obj) {
      for (let key of Object.getOwnPropertyNames(obj)) {
        options.push({
          label: label ? `${label}.${key}` : key,
          type: "property",
          detail: ``,
        });
      }
    }
  };
  return [
    {
      label: "context",
      type: "property",
      detail: "The context param.",
      info: "Holds info about the invocation of the command. Namely, `text`, which is the current text in the editor, `markwhen`, which is the current parsed document, and `editor`, which holds `selections`, information about the user's current selection.",
    },
    {
      label: "context.text",
      type: "string",
      detail: "Current editor text.",
    },
    {
      label: "context.markwhen",
      type: "property",
      detail: "Parsed markwhen tree",
    },
    {
      label: "context.editor",
      type: "property",
      detail: "Contains the editor's selections",
    },
    {
      label: "context.editor.selections",
      type: "property",
      detail: "The editor's selections",
    },
    {
      label: "isEvent",
      type: "function",
      detail: "Whether the current node is an event node",
    },
    {
      label: "walk",
      type: "function",
      detail: "Iterate through events",
      info: "Usage: for (const { path, node } of walk(context.markwhen.events)) { ... }",
    },
    {
      label: "nodeFromStringIndex",
      type: "function",
      detail: "Get the node at the given index, if there is one.",
    },
  ];
};

onMounted(() => {
  cm.value = markRaw(
    new EditorView({
      state: EditorState.create({
        doc: commandScript.value || 'return "Hello, world!"',
        extensions: [
          autocompletion(),
          codeFolding(),
          foldGutter(),
          history(),
          tooltips({
            position: "absolute",
          }),
          syntaxHighlighting(classHighlighter),
          bracketMatching(),
          closeBrackets(),
          EditorView.updateListener.of((vu) => {
            commandScript.value = vu.state.sliceDoc();
          }),
          keymap.of([
            ...defaultKeymap,
            {
              key: "Tab",
              run: (editor: EditorView) => {
                const result = acceptCompletion(editor);
                if (result) {
                  return true;
                }
                return false;
              },
            },
            indentWithTab,
          ]),
          javascript(),
          javascriptLanguage.data.of({
            autocomplete: completeFromList(getCompletions()),
          }),
        ],
      }),
      parent: codeMirrorContainer.value,
    })
  );
});

const run = () => {
  pageStore.activePageState?.commandRunner.runCommand(commandScript.value);
};
const close = () => {
  dialogShowing.value = false;
};
</script>

<template>
  <Dialog
    v-model="dialogShowing"
    class="lg:h-[600px] lg:w-[800px] overflow-hidden"
    :dismissable="false"
  >
    <template #header>
      <div
        class="p-2 flex flex-row items-center dark:text-white text-zinc-800 text-sm font-bold w-full"
      >
        <span>Command</span>
        <div class="flex flex-row ml-auto gap-2">
          <button
            v-if="pageStore.activePageState"
            @click="run"
            class="flex flex-row items-center rounded-sm gap-1 dark:bg-emerald-800 dark:text-teal-50 bg-emerald-200 text-teal-800 hover:bg-emerald-300 dark:hover:bg-emerald-700 px-2 py-px"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="w-4 h-4"
              width="40"
              height="40"
              viewBox="0 0 24 24"
              stroke-width="2"
              stroke="currentColor"
              fill="none"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
              <path
                d="M6 4v16a1 1 0 0 0 1.524 .852l13 -8a1 1 0 0 0 0 -1.704l-13 -8a1 1 0 0 0 -1.524 .852z"
                stroke-width="0"
                fill="currentColor"
              ></path></svg
            ><span>Run</span>
          </button>
          <button
            class="rounded-sm bg-zinc-200 dark:bg-zinc-700 dark:hover:bg-zinc-600 hover:bg-zinc-300 dark:text-white p-1"
            @click="close"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-5 w-5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fill-rule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clip-rule="evenodd"
              ></path>
            </svg>
          </button>
        </div></div
    ></template>
    <form
      class="w-full flex px-2 pb-2 flex-col gap-2 h-full overflow-hidden"
      @submit.prevent="save"
    >
      <input
        ref="prefixInput"
        type="text"
        placeholder="Name"
        v-model="commandNameRef"
        class="w-full rounded-sm py-1 px-2 outline-hidden dark:bg-zinc-800 font-bold dark:text-white bg-white font-mono text-sm"
        required
      />
      <div class="flex flex-col grow overflow-hidden">
        <span
          class=""
          :style="`font-family: 'iA-Mono', monospace; font-size: ${editorFontSize}`"
          ><span class="tok-keyword">async function </span>
          <span class="tok-variableName">command</span>(<span
            class="tok-variableName"
            >context</span
          >) {</span
        >
        <OverflowShadowContainer
          style="overflow: auto hidden; grow: 1"
          :inner-div-classes="'flex noScrollBar'"
        >
          <div
            id="scriptCodemirrorContainer"
            ref="codeMirrorContainer"
            class="dark:bg-zinc-800 bg-white overflow-auto grow rounded-sm"
          ></div>
        </OverflowShadowContainer>
        <span
          class=""
          :style="`font-family: 'iA-Mono', monospace; font-size: ${editorFontSize}`"
          >}</span
        >
      </div>
      <div class="flex flex-row mt-2 gap-2">
        <DialogSecondaryButton
          class="ml-auto"
          @click.prevent="dialogShowing = false"
        >
          Close
        </DialogSecondaryButton>
        <DialogPrimaryButton
          :disabled="!commandNameRef || !commandScript"
          @click="save"
          >{{ saveButtonText }}
        </DialogPrimaryButton>
      </div>
    </form></Dialog
  >
</template>

<style>
@reference "../index.css";
#scriptCodemirrorContainer .cm-gutters {
  @apply dark:bg-zinc-800 bg-white;
}
#scriptCodemirrorContainer .cm-gutter {
  @apply dark:bg-zinc-800 bg-white;
}

#scriptCodemirrorContainer .cm-content {
  font-family: iA-Mono, monospace;
  font-size: v-bind(editorFontSize);
}

.tok-keyword {
  @apply dark:text-red-500 text-red-700;
}
.tok-variableName {
  @apply dark:text-blue-400 text-blue-600;
}
.tok-string {
  @apply dark:text-orange-500 text-orange-600;
}
</style>
