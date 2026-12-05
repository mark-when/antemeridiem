<script setup lang="ts">
import { usePageStore } from "@/Pages/pageStore";
import { computed, ref } from "vue";
import type { CollabUser } from "@/Editor/CodeMirror/collab/collabUser";
import CollabUserCircle from "./CollabUserCircle.vue";

const props = defineProps<{ pageId: number }>();

const pageStore = usePageStore();
const otherCollabUsers = computed(() => {
  const others = pageStore.pageStates[props.pageId]?.collab?.otherCollabUsers;
  if (others) {
    const all = Object.entries(others)
      .map(([id, user]) => {
        const u = user as CollabUser;
        return u;
      })
      .sort((a, b) => (a.uid || "").localeCompare(b.uid || ""));
    return {
      firstThree: all.slice(0, 3),
      and: all.slice(3).length,
    };
  }
  return {
    firstThree: [],
    others: [],
  };
});
</script>

<template>
  <div
    v-if="otherCollabUsers.firstThree.length"
    class="flex flex-row items-center"
    :style="otherCollabUsers.firstThree.length > 1 ? `margin-right: -4px` : ''"
  >
    <CollabUserCircle
      v-for="(u, i) in otherCollabUsers.firstThree"
      :user="u"
      :style="{
        transform: `translateX(-${i * 4}px)`,
      }"
    ></CollabUserCircle>
    <div
      class=""
      v-if="otherCollabUsers.and"
      style="transform: translateX(-8px)"
    >
      +{{ otherCollabUsers.and }}
    </div>
  </div>
</template>

<style scoped></style>
