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
    class="rounded-sm bg-mw-elevated group hover:bg-mw-hover flex flex-col px-2 py-2 text-mw-text-secondary cursor-pointer gap-2"
    style="min-width: 0"
    @click="$emit('preview')"
  >
    <div class="flex flex-row items-start gap-2">
      <div class="flex flex-col">
        <span class="font-semibold text-xs font-mono">
          {{ command.name }}
        </span>
        <div
          class="flex flex-row items-center gap-1 text-xs font-bold text-mw-text-muted"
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
        class="rounded-sm text-xs font-bold px-2 py-[2px] ml-auto bg-mw-accent text-mw-text-on-accent hover:bg-mw-accent-hover"
        @click.stop="addCommunityCommand"
      >
        Add
      </button>
      <button
        v-else
        class="rounded-sm text-xs font-bold px-2 py-[2px] ml-auto hover:bg-mw-active text-mw-text-secondary hover:text-mw-text"
        @click.stop="remove"
      >
        Remove
      </button>
    </div>
    <hr class="border-mw-border" />
    <span class="text-sm font-medium text-mw-text-secondary">
      {{ command.description }}
    </span>
    <hr class="border-mw-border" />
    <div
      class="text-xs font-medium font-mono whitespace-pre overflow-hidden text-ellipsis relative"
    >
      <span>{{ command.script.split("\n").slice(0, 3).join("\n") }}</span>
      <div
        class="absolute inset-0 pointer-events-none bg-linear-to-b from-transparent to-mw-elevated group-hover:to-mw-hover"
      ></div>
    </div>
  </div>
</template>

<style scoped></style>
