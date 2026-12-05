<script setup lang="ts">
import Spinner from "@/utilities/Spinner.vue";
import ShadowCard from "./ShadowCard.vue";

const props = defineProps<{
  isDeletable: boolean;
  url: string;
  state: "loading" | "idle";
}>();
const emit = defineEmits<{ (event: "del"): void; (event: "select"): void }>();
</script>

<template>
  <ShadowCard @click="emit('select')" class="cursor-pointer group">
    <div class="flex flex-row gap-4">
      <div class="h-8 w-8 flex items-center justify-center shrink-0">
        <Spinner class="h-5 w-5" v-if="state === 'loading'"></Spinner>
        <svg
          v-else
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-full w-full group-hover:text-theme-500 dark:group-hover:text-theme-400"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <rect x="8" y="8" width="8" height="8" rx="1" />
        </svg>
      </div>
      <div class="flex flex-col justify-center ellipsis">
        <span>{{ url }}</span>
      </div>
      <div class="ml-auto shrink-0 hidden group-hover:block" v-if="isDeletable">
        <button
          class="p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 active:text-zinc-800 dark:active:text-zinc-300 dark:text-zinc-400 text-zinc-600 rounded-sm"
          @click.stop="emit('del')"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4"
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
      </div>
    </div>
  </ShadowCard>
</template>

<style scoped>
.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: pre;
}
</style>
