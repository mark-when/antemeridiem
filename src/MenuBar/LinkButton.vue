<template>
  <a
    class="shrink-0 flex flex-col w-full px-2 py-1 transition-all duration-100 bg-zinc-50 hover:bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 font-medium"
    :href="item.link"
    target="_blank"
  >
    <div
      class="flex flex-row items-center underline"
      style="text-overflow: ellipsis; white-space: nowrap; overflow: hidden"
    >
      <div class="h-4 w-4 ml-2 mr-4" v-html="item.icon"></div>
      {{ item.text }}
      →
    </div>
    <div class="text-zinc-500 ml-10 text-xs" v-if="item.subtext">
      {{ item.subtext }}
    </div>
  </a>
</template>

<script lang="ts">
export default {
  props: ["item"],
};
</script>

<style></style>
