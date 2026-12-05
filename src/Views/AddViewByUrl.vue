<script setup lang="ts">
import { ref } from "vue";
import ShadowCard from "./ShadowCard.vue";
import { useSettingsStore } from "@/Settings/settingsStore";
import { usePage } from "@/Pages/composables/usePage";

const settings = useSettingsStore();
const { visualizations } = usePage();

const addUrl = ref<string>();
async function add() {
  if (!addUrl.value) {
    alert("Not a valid url");
    return;
  }
  try {
    const url = new URL(addUrl.value);
  } catch (e) {
    alert("That's not a valid url.");
    return;
  }
  settings.viewUrls.push(addUrl.value);
  addUrl.value = "";
}

const scan = () => visualizations.scan();
</script>

<template>
  <div class="flex flex-col dark:text-zinc-400 text-zinc-500 gap-2">
    <ShadowCard>
      <span>Add view by url</span>
      <form @submit.prevent="add" class="flex flex-col gap-1">
        <input
          type="text"
          placeholder="http://localhost:6180"
          class="px-1"
          v-model="addUrl"
        />
        <div class="flex flex-row justify-end" v-if="addUrl">
          <button role="button">Add</button>
        </div>
      </form>
    </ShadowCard>
    <div class="flex px-4 flex-col gap-2 text-xs">
      <p>
        Views served on localhost between ports 6180 and 6280 can be detected
        automatically.&nbsp;<button class="inline" @click="scan">
          <div class="flex flex-row items-center gap-1 hover:underline">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="1 1 22 22"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-2 w-2"
            >
              <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
              <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
              <path d="M8 16H3v5" /></svg
            >Scan
          </div>
        </button>
      </p>
      <a
        href="https://docs.markwhen.com/visualizations.html"
        class="flex flex-row items-center hover:underline gap-1"
        target="_blank"
        ><svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-3 w-3"
        >
          <path
            d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"
          />
          <path d="M8 11h8" />
          <path d="M8 7h6" /></svg
        ><span>How to create your own view</span></a
      >
    </div>
  </div>
</template>

<style scoped></style>
