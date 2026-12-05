<script setup lang="ts">
import Dialog from "@/Dialog/Dialog.vue";
import type { CommunityCommand } from "./commands.types";
import { usePageStore } from "@/Pages/pageStore";
import { useSettingsStore } from "@/Settings/settingsStore";
import OverflowShadowContainer from "@/Storage/OverflowShadowContainer.vue";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { computed, ref, onMounted, markRaw, watchEffect } from "vue";
import { javascript, javascriptLanguage } from "@codemirror/lang-javascript";
import { syntaxHighlighting } from "@codemirror/language";
import { classHighlighter } from "@lezer/highlight";

const props = defineProps<{
  showing: boolean;
  previewCommand?: CommunityCommand;
}>();

const emit = defineEmits<{
  (event: "update:modelValue", value: boolean): void;
  (event: "fork"): void;
}>();

const pageStore = usePageStore();
const settingsStore = useSettingsStore();
const editorFontSize = computed(() => settingsStore.editorFontSize + "pt");
const showing = computed({
  get() {
    return props.showing;
  },
  set(v) {
    emit("update:modelValue", v);
  },
});

const run = () => {
  const script = props.previewCommand?.script;
  script && pageStore.activePageState?.commandRunner.runCommand(script);
};
const codeMirrorContainer = ref();

const cm = ref<EditorView>();
onMounted(() => {
  cm.value = markRaw(
    new EditorView({
      state: EditorState.create({
        doc: props.previewCommand?.script,
        extensions: [
          EditorState.readOnly.of(true),
          syntaxHighlighting(classHighlighter),
          javascript(),
        ],
      }),
      parent: codeMirrorContainer.value,
    })
  );
});

watchEffect(() => {
  cm.value?.dispatch({
    changes: {
      insert: props.previewCommand?.script,
      from: 0,
      to: cm.value.state.sliceDoc().length,
    },
  });
});

const added = computed(
  () =>
    props.previewCommand?.name &&
    settingsStore.communityCommands[props.previewCommand.name]
);

const add = () => {
  const c = props.previewCommand;
  if (c) {
    settingsStore.communityCommands[c.name] = c;
  }
};

const remove = () => {
  const c = props.previewCommand;
  if (c) {
    delete settingsStore.communityCommands[c.name];
  }
};

const fork = () => {
  emit("fork");
  showing.value = false;
};
</script>

<template>
  <Dialog
    v-model="showing"
    :dismissable="true"
    class="lg:h-[600px] lg:w-[800px] overflow-hidden"
    ><template #header>
      <div
        class="p-2 flex flex-row items-center dark:text-white text-zinc-800 text-sm font-bold w-full"
      >
        <span class="text-sm font-mono mt-px">{{ previewCommand?.name }}</span
        >&nbsp;<span> v{{ previewCommand?.version }}</span>
        <div class="flex flex-row ml-auto gap-2">
          <button
            @click="fork"
            class="flex flex-row items-center gap-1 px-2 rounded-sm bg-zinc-200 dark:bg-zinc-700 dark:hover:bg-zinc-600 hover:bg-zinc-300 dark:text-white py-[2px]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4"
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
              <path d="M12 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"></path>
              <path d="M7 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"></path>
              <path d="M17 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"></path>
              <path d="M7 8v2a2 2 0 0 0 2 2h6a2 2 0 0 0 2 -2v-2"></path>
              <path d="M12 12l0 4"></path></svg
            ><span>Fork</span>
          </button>
          <button
            class="rounded-sm font-bold px-4 py-[2px] ml-auto bg-zinc-600 text-zinc-50 hover:bg-zinc-700"
            v-if="!added"
            @click="add"
          >
            Add
          </button>
          <button
            v-else
            @click="remove"
            class="rounded-sm font-bold px-4 py-[2px] ml-auto dark:text-zinc-300 dark:hover:text-zinc-50 text-zinc-800 hover:text-zinc-50 hover:bg-zinc-700"
          >
            Remove
          </button>
        </div>
      </div></template
    >
    <div class="flex flex-col gap-2 px-2 overflow-hidden">
      <div class="dark:text-zinc-300 font-medium">
        {{ previewCommand?.description }}
      </div>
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
            id="previewScriptCodemirrorContainer"
            ref="codeMirrorContainer"
            class="dark:bg-zinc-800 bg-zinc-100 overflow-auto grow pl-3"
          ></div>
        </OverflowShadowContainer>
        <span
          class=""
          :style="`font-family: 'iA-Mono', monospace; font-size: ${editorFontSize}`"
          >}</span
        >
      </div>
    </div></Dialog
  >
</template>

<style>
@reference "../index.css";

#previewScriptCodemirrorContainer .cm-gutters {
  @apply dark:bg-zinc-800 bg-zinc-100;
}
#previewScriptCodemirrorContainer .cm-gutter {
  @apply dark:bg-zinc-800 bg-zinc-100;
}

#previewScriptCodemirrorContainer .cm-content {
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
