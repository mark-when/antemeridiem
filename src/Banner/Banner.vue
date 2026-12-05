<script setup lang="ts">
const currentDomain = window.location.hostname;
</script>

<template>
  <div
    v-if="currentDomain === 'app.markwhen.com'"
    class="bg-orange-300 py-1 px-2 font-medium text-orange-950 flex flex-row items-center justify-center"
  >
    <p>
      <a href="https://app.markwhen.com" class="underline">app.markwhen.com</a>
      is moving to
      <a href="https://meridiem.markwhen.com" class="underline"
        >meridiem.markwhen.com</a
      >. Same app, different domain. Move your local documents ASAP.
    </p>
  </div>
</template>

<style scoped></style>
