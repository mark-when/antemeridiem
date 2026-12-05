<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useDraftsStore } from "@/Storage/draftsStore";
import NewStorageButton from "@/Sidebar/NewStorageButton.vue";
import StorageHeader from "@/Sidebar/StorageHeader.vue";
import DraftItems from "@/Storage/DraftItems.vue";

const draftsStore = useDraftsStore();
onMounted(() => draftsStore.refreshDrafts());

const collapsed = ref(false);
</script>

<template>
  <div class="flex flex-col mb-6">
    <StorageHeader class="top-16" @click="collapsed = !collapsed">
      <span class="overflow-hidden text-ellipsis whitespace-pre text-xs"
        >BROWSER (LOCAL/OFFLINE)</span
      ><button
        @click.prevent.stop="draftsStore.showingDialog = true"
        class="ml-auto p-1 dark:hover:bg-zinc-800 hover:bg-zinc-200 bg-zinc-200/50 dark:bg-zinc-800/50 rounded-sm"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="4 4 12 12"
          fill="currentColor"
          class="w-3 h-3"
        >
          <path
            d="M10.75 6.75a.75.75 0 00-1.5 0v2.5h-2.5a.75.75 0 000 1.5h2.5v2.5a.75.75 0 001.5 0v-2.5h2.5a.75.75 0 000-1.5h-2.5v-2.5z"
          ></path>
        </svg>
      </button>
    </StorageHeader>
    <div class="flex flex-col" v-show="!collapsed">
      <NewStorageButton
        class="mb-px"
        @click.prevent="draftsStore.showingDialog = true"
      ></NewStorageButton>
      <DraftItems></DraftItems>
    </div>
  </div>
</template>

<style scoped>
.timelineItemName {
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}
</style>
