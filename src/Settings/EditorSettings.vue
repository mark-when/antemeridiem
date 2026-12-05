<script setup lang="ts">
import SettingsSelect from "./SettingsSelect.vue";
import Switch from "@/utilities/Switch.vue";
import KVTable from "./KVTable.vue";
import { useSettingsStore } from "./settingsStore";
import { computed } from "vue";
import type { FileType } from "@/Storage/Storager";
import SettingsDivider from "./SettingsDivider.vue";
import SettingsSubHeader from "./SettingsSubHeader.vue";
import SettingsSubsection from "./SettingsSubsection.vue";

const settingsStore = useSettingsStore();
const fontSizes = [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20];
const fonts = ["iA-Mono", "iA-Duo", "iA-Quattro", "Virgil", "system-ui"];

const makeFontBinding = (fileType: FileType) =>
  computed({
    get: () => settingsStore.resolveEditorAppearance(fileType).font,
    set: (value) =>
      settingsStore.updateEditorAppearance(fileType, { font: value }),
  });

const makeFontSizeBinding = (fileType: FileType) =>
  computed({
    get: () => settingsStore.resolveEditorAppearance(fileType).fontSize,
    set: (value) =>
      settingsStore.updateEditorAppearance(fileType, {
        fontSize: Number(value),
      }),
  });

const markwhenFont = makeFontBinding("markwhen");
const markwhenFontSize = makeFontSizeBinding("markwhen");
const markdownFont = makeFontBinding("markdown");
const markdownFontSize = makeFontSizeBinding("markdown");
const plaintextFont = makeFontBinding("plaintext");
const plaintextFontSize = makeFontSizeBinding("plaintext");
</script>

<template>
  <div class="flex flex-col gap-6 pb-4">
    <SettingsSubsection>
      <div class="flex flex-col w-full gap-2">
        <div class="flex items-center text-sm text-zinc-600 dark:text-zinc-200">
          <label for="editorKeymap" class="mr-auto">Autosave</label>
          <Switch v-model="settingsStore.autosave"></Switch>
        </div>
      </div>
      <div class="flex flex-col w-full gap-2">
        <div class="flex items-center text-sm text-zinc-600 dark:text-zinc-200">
          <label for="editorKeymap" class="mr-auto">Keymap</label
          ><SettingsSelect
            id="editorKeymap"
            v-model="settingsStore.keyboard.defaultKeymap"
          >
            <option value="default">Default</option>
            <option value="emacs">Emacs</option>
            <option value="vim">Vim</option>
            <option value="vscode">VS Code</option>
          </SettingsSelect>
        </div>
      </div>
    </SettingsSubsection>
    <SettingsSubsection title="Markdown">
      <div class="flex text-sm items-center justify-center">
        <label for="markdownFont" class="mr-auto">Font</label>
        <SettingsSelect v-model="markdownFont" id="markdownFont">
          <option v-for="font in fonts" :value="font">
            {{ font }}
          </option>
        </SettingsSelect>
      </div>
      <div class="flex text-sm items-center justify-center">
        <label for="markdownFontSize" class="mr-auto">Font size</label>
        <SettingsSelect v-model="markdownFontSize" id="markdownFontSize">
          <option v-for="fontSize in fontSizes" :value="fontSize">
            {{ fontSize }} px
          </option>
        </SettingsSelect>
      </div>
    </SettingsSubsection>
    <SettingsSubsection title="Markwhen">
      <div class="flex flex-col gap-1">
        <div class="flex text-sm items-center justify-center">
          <label for="markwhenFont" class="mr-auto">Font</label>
          <SettingsSelect v-model="markwhenFont" id="markwhenFont">
            <option v-for="font in fonts" :value="font">
              {{ font }}
            </option>
          </SettingsSelect>
        </div>
        <div class="flex text-sm items-center justify-center">
          <label for="markwhenFontSize" class="mr-auto">Font size</label>
          <SettingsSelect v-model="markwhenFontSize" id="markwhenFontSize">
            <option v-for="fontSize in fontSizes" :value="fontSize">
              {{ fontSize }} px
            </option>
          </SettingsSelect>
        </div>
        <div class="flex flex-col text-sm">
          <div class="flex flex-row items-center justify-center">
            <label for="useIncremental" class="mr-auto"
              >Incremental parsing</label
            >
            <Switch
              id="useIncremental"
              v-model="settingsStore.incrementalParsing"
            ></Switch>
          </div>
          <div class="text-sm text-zinc-400">
            Reparse only sections of the document that have been edited instead
            of the whole document. Should make for faster editing.
          </div>
        </div>
        <div class="flex flex-col gap-1">
          <p class="font-medium text-sm">Snippets</p>
          <div class="text-sm text-zinc-400">
            Snippets let you define completions that activate while you type.
            Read more
            <a
              href="https://docs.markwhen.com/interface/snippets.html"
              class="underline"
              target="_blank"
              >here</a
            >.
          </div>
          <KVTable
            v-model="settingsStore.snippets"
            key-name="Prefix"
            key-placeholder="prefix"
            value-placeholder="template"
            value-name="Snippet"
            dialog-title="Snippet"
            v-slot="slotProps"
          >
          </KVTable>
        </div>
        <div class="flex flex-col text-sm pt-4">
          <div class="flex flex-row items-center justify-center">
            <label for="collapseOld" class="mr-auto">Collapse old events</label>
            <Switch
              id="collapseOld"
              v-model="settingsStore.collapseOld"
            ></Switch>
          </div>
          <div class="text-sm text-zinc-400">
            Collapse groups of events that are more than 30 days old.
          </div>
        </div>
      </div>
    </SettingsSubsection>
    <SettingsSubsection title="Other file types">
      <div class="flex text-sm items-center justify-center">
        <label for="plaintextFont" class="mr-auto">Font</label>
        <SettingsSelect v-model="plaintextFont" id="plaintextFont">
          <option v-for="font in fonts" :value="font">
            {{ font }}
          </option>
        </SettingsSelect>
      </div>
      <div class="flex text-sm items-center justify-center">
        <label for="plaintextFontSize" class="mr-auto">Font size</label>
        <SettingsSelect v-model="plaintextFontSize" id="plaintextFontSize">
          <option v-for="fontSize in fontSizes" :value="fontSize">
            {{ fontSize }} px
          </option>
        </SettingsSelect>
      </div>
    </SettingsSubsection>
  </div>
</template>
