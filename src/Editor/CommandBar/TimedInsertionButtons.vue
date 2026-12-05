<script setup lang="ts">
import CommandBarButtonGroup from "./CommandBarButtonGroup.vue";
import CommandBarButton from "./CommandBarButton.vue";
import { usePage } from "@/Pages/composables/usePage";

const { codeMirror, newEvent } = usePage();

const createNewEvent = () => newEvent.prompt();
const props = defineProps<{ enabled: boolean }>();
</script>

<template>
  <CommandBarButtonGroup>
    <CommandBarButton :disabled="!enabled" @click.stop="createNewEvent">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="4 4 12 12"
        fill="currentColor"
        class="md:w-4 md:h-4 h-5 w-5"
      >
        <path
          d="M10.75 6.75a.75.75 0 00-1.5 0v2.5h-2.5a.75.75 0 000 1.5h2.5v2.5a.75.75 0 001.5 0v-2.5h2.5a.75.75 0 000-1.5h-2.5v-2.5z"
        ></path>
      </svg>
    </CommandBarButton>
  </CommandBarButtonGroup>
</template>

<style scoped></style>
