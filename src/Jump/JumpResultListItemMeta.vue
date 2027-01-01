<script setup lang="ts">
import { useTagColor } from "@/Drawer/ViewSettings/Tags/composables/useTagColor";
import type { Eventy } from "@markwhen/parser";
import { isEvent,  } from "@markwhen/parser";

const props = defineProps<{ path: string, node: Eventy }>();
</script>

<template>
  <div class="flex flex-row gap-1">
    <div
      class="text-xs text-mw-text-muted"
      v-if="isEvent(node) && (node).firstLine.datePart"
    >
      {{ (node).firstLine.datePart }}
    </div>
    <div class="flex flex-row gap-[2px] items-center">
      <div
        class="w-3 h-3 rounded-sm border-2 border-white"
        v-for="tag in node.tags"
        :style="{
          backgroundColor: `rgba(${useTagColor(path, tag).value}, 1)`,
        }"
      ></div>
    </div>
  </div>
</template>

<style scoped></style>
