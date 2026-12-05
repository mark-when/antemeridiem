<script setup lang="ts">
import { computed, ref, watch } from "vue";
import EditKVEntryDialog from "./EditKVEntryDialog.vue";

const props = defineProps<{
  modelValue: { [k: string]: string | number };
  keyName: string;
  valueName: string;
  dialogTitle: string;
  keyPlaceholder: string;
  valuePlaceholder: string;
}>();

const emit = defineEmits<{
  (event: "update:modelValue", v: { [k: string]: string | number }): void;
}>();

const kv = computed(() =>
  Object.entries(props.modelValue).sort((a, b) => a[0].localeCompare(b[0])),
);

const showDialog = ref(false);
const dialogProps = ref<{
  k?: string;
  v?: string;
  overwrite?: string;
}>({});

watch(showDialog, (showing) => {
  if (!showing) {
    dialogProps.value = {};
  }
});

const save = (
  prefix: string,
  template: string | number,
  overwrite?: string,
) => {
  const newSnippets = { ...props.modelValue };
  if (overwrite) {
    delete newSnippets[overwrite];
  }
  newSnippets[prefix] = template;
  emit("update:modelValue", newSnippets);
};

const edit = (prefix: string, template: string | number) => {
  dialogProps.value = {
    k: prefix,
    v: "" + template,
    overwrite: prefix,
  };
  showDialog.value = true;
};

const del = (sn: string) => {
  const snippets = props.modelValue;
  delete snippets[sn];
  emit("update:modelValue", snippets);
};
</script>

<template>
  <table class="">
    <colgroup>
      <col style="width: 35%" />
      <col style="width: 60%" />
      <col style="width: 5%" />
    </colgroup>
    <thead>
      <tr class="text-sm text-left">
        <th class="pl-4 font-normal">{{ keyName }}</th>
        <th class="pl-4 font-normal">{{ valueName }}</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="kvPair in kv"
        class="font-mono text-xs group hover:bg-zinc-100 dark:hover:bg-zinc-800"
      >
        <td class="gr cursor-pointer pl-4" @click="edit(kvPair[0], kvPair[1])">
          {{ kvPair[0] }}
        </td>
        <td class="cursor-pointer" @click="edit(kvPair[0], kvPair[1])">
          {{ kvPair[1] }}
        </td>
        <td class="inline-flex items-center justify-center">
          <button
            class="flex items-center justify-center text-transparent rounded-xs group-hover:text-red-500"
            @click="del(kvPair[0])"
          >
            <svg
              data-v-30913dd0=""
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                data-v-30913dd0=""
                fill-rule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clip-rule="evenodd"
              ></path>
            </svg>
          </button>
        </td>
      </tr>
    </tbody>
  </table>
  <button
    class="text-sm font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 w-full flex items-center gap-1 px-4"
    @click="showDialog = true"
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="4 4 12 12"
      fill="currentColor"
      class="w-3 h-3"
    >
      <path
        d="M10.75 6.75a.75.75 0 00-1.5 0v2.5h-2.5a.75.75 0 000 1.5h2.5v2.5a.75.75 0 001.5 0v-2.5h2.5a.75.75 0 000-1.5h-2.5v-2.5z"
      ></path></svg
    >Add
  </button>
  <EditKVEntryDialog
    :title="dialogTitle"
    v-model="showDialog"
    v-bind="dialogProps"
    @save="save"
    :key-placeholder="keyPlaceholder"
    :value-placeholder="valuePlaceholder"
    v-slot="slotProps"
    ><slot v-bind="slotProps"></slot
  ></EditKVEntryDialog>
</template>

<style scoped>
td {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: pre;
}
table {
  table-layout: fixed;
  width: 100%;
}
</style>
