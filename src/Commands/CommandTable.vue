<script setup lang="ts">
import { computed } from "vue";
import { useSettingsStore } from "@/Settings/settingsStore";

const emit = defineEmits<{
  (event: "edit", commandName: string): void;
  (event: "new"): void;
}>();

const settingsStore = useSettingsStore();

const kv = computed(() =>
  Object.entries(settingsStore.commands).sort((a, b) =>
    a[0].localeCompare(b[0]),
  ),
);

const del = (sn: string) => {
  delete settingsStore.commands[sn];
};
</script>

<template>
  <div class="flex flex-col gap-1">
    <table class="">
      <colgroup>
        <col style="width: 35%" />
        <col style="width: 60%" />
        <col style="width: 5%" />
      </colgroup>
      <thead>
        <tr class="font-normal text-sm text-left">
          <th class="pl-4">Name</th>
          <th class="pl-4">Command</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="kvPair in kv"
          class="font-mono text-xs group hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <td class="gr cursor-pointer pl-4" @click="emit('edit', kvPair[0])">
            {{ kvPair[0] }}
          </td>
          <td
            class="cursor-pointer whitespace-nowrap overflow-hidden text-ellipsis"
            @click="emit('edit', kvPair[0])"
          >
            {{ kvPair[1]["scriptText"] }}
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
      class="text-sm font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 w-full flex items-center gap-1 pl-4"
      @click="emit('new')"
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
      >Create
    </button>
  </div>
</template>

<style scoped>
td {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
table {
  table-layout: fixed;
  width: 100%;
}
</style>
