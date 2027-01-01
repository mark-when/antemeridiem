<script setup lang="ts">
defineProps<{ keyboardKey: string }>();
</script>

<template>
  <div class="ml-2 z-10 flex flex-row items-center justify-center mb-px">
    <div
      class="bg-mw-accent-subtle rounded-sm px-1 text-sm text-mw-accent key relative"
    >
      {{ keyboardKey }}
    </div>
  </div>
</template>

<style scoped>
@reference "../index.css";

.key {
  line-height: 1.05rem;
  min-width: 16px;
}
.key::before {
  @apply bg-mw-accent-border rounded shadow;
  content: "";
  position: absolute;
  bottom: calc(1px * -1.5);
  left: 0px;
  right: 0px;
  height: calc(100% + 1px);
  z-index: -1;
}
</style>
