<script setup lang="ts">
import { lastHoverPosition } from "@/Editor/CodeMirror/composables/useHoverExtension";
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import {
  equivalentPaths,
  type EventPath,
} from "@/Views/ViewOrchestrator/useStateSerializer";
import { computed } from "vue";
import { usePage } from "@/Pages/composables/usePage";

const props = defineProps<{ eventPath: EventPath }>();

const { canHover } = useIsTouchscreen();
const { codeMirror, eventDetail } = usePage();

const hovering = computed(
  () =>
    (codeMirror.hoveringEventPaths.value &&
      equivalentPaths(props.eventPath, codeMirror.hoveringEventPaths.value)) ||
    false
);

let previouslyLastHoverPosition = undefined as number | undefined;
const events = canHover.value
  ? {
      mouseover: (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        previouslyLastHoverPosition = lastHoverPosition.value;
        lastHoverPosition.value = undefined;
        codeMirror.setHoveringEventPaths(props.eventPath);
        // hovering.value = true;
      },
      mouseleave: (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        lastHoverPosition.value = previouslyLastHoverPosition;
        codeMirror.clearHoveringEvent();
      },
    }
  : {};

const select = () => eventDetail.setDetailEventPath(props.eventPath);
</script>

<template>
  <div
    class="rounded-sm pt-px text-xs select-none pl-1 relative"
    :class="{
      'text-transparent': !hovering,
      'text-zinc-400 dark:text-zinc-500': hovering,
    }"
    style="font-family: system-ui"
    v-on="events"
  >
    <div class="flex flex-row items-center gap-[2px] px-px">
      <button class="" @click="select" title="Show details">Show detail</button>
    </div>
    <!-- 
      This is here to capture the mouse between the event row and this inline element
      Otherwise there was a pixel gap that would briefly cause the event above it to be
      in the hover state
    -->
    <div
      class="absolute left-0 right-0"
      style="top: -1px; bottom: -1px; z-index: -1"
    ></div>
  </div>
</template>

<style scoped></style>
