<script setup lang="ts">
import { computed } from "vue";
import Tag from "../Drawer/ViewSettings/Tags/Tag.vue";
import { usePage } from "@/Pages/composables/usePage";

const props = defineProps<{ tags: string[] }>();
const { tags } = usePage()

const ourTags = computed(() => props.tags);
// const notOurTags = computed(() =>
//   tags.value.filter((t) => !ourTags.value.includes(t))
// );
// const toggle = (tag: string) => {};
</script>

<template>
  <div class="flex flex-col pb-3">
    <div class="flex flex-row px-1 overflow-auto pb-2">
      <div
        class="w-full h-6 px-2 py-1 mt-1 font-bold text-mw-text-muted"
        v-if="ourTags.length === 0"
      >
        (untagged)
      </div>
    </div>
  </div>
</template>

<style scoped></style>
