<script setup lang="ts">
import { useSettingsStore } from "@/Settings/settingsStore";
import type { CommunityCommand } from "./commands.types";
import { computed } from "vue";

const props = defineProps<{ command: CommunityCommand }>();
defineEmits<{ (event: "preview"): void }>();

const settingsStore = useSettingsStore();
const added = computed(
  () => settingsStore.communityCommands[props.command.name]
);
const addCommunityCommand = () => {
  if (!settingsStore.communityCommands) {
    settingsStore.communityCommands = {
      [props.command.name]: props.command,
    };
  } else {
    settingsStore.communityCommands[props.command.name] = props.command;
  }
};
const remove = () => {
  delete settingsStore.communityCommands[props.command.name];
};
</script>

<template>
  <div
    class="rounded-sm dark:bg-zinc-800 group bg-zinc-100 hover:bg-zinc-100 flex flex-col px-2 py-2 dark:hover:bg-zinc-700 dark:text-zinc-300 cursor-pointer gap-2"
    style="min-width: 0"
    @click="$emit('preview')"
  >
    <div class="flex flex-row items-start gap-2">
      <div class="flex flex-col">
        <span class="font-semibold text-xs font-mono">
          {{ command.name }}
        </span>
        <div
          class="flex flex-row items-center gap-1 text-xs font-bold dark:text-zinc-500 text-zinc-400"
        >
          <span class=""> v{{ command.version }} </span>
          <span>·</span>
          <span class="">
            {{ command.author }}
          </span>
        </div>
      </div>
      <button
        v-if="!added"
        class="rounded-sm text-xs font-bold px-2 py-[2px] ml-auto bg-zinc-600 text-zinc-50 hover:bg-zinc-500"
        @click.stop="addCommunityCommand"
      >
        Add
      </button>
      <button
        v-else
        class="rounded-sm text-xs font-bold px-2 py-[2px] ml-auto hover:bg-zinc-500 dark:text-zinc-300 dark:hover:text-zinc-50 text-zinc-600 hover:text-zinc-50"
        @click.stop="remove"
      >
        Remove
      </button>
    </div>
    <hr class="dark:border-zinc-700" />
    <span class="text-sm font-medium text-zinc-600 dark:text-zinc-300">
      {{ command.description }}
    </span>
    <hr class="dark:border-zinc-700" />
    <div
      class="text-xs font-medium font-mono whitespace-pre overflow-hidden text-ellipsis relative"
    >
      <span>{{ command.script.split("\n").slice(0, 3).join("\n") }}</span>
      <div
        class="absolute inset-0 pointer-events-none bg-linear-to-b from-transparent dark:to-zinc-800 dark:group-hover:to-zinc-700 to-zinc-100 group-hover:to-zinc-200"
      ></div>
    </div>
  </div>
</template>

<style scoped></style>
