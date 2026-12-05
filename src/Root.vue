<script setup lang="ts"></script>

<template>
  <UApp
    :tooltip="{
      delayDuration: 400,
      disableHoverableContent: true,
      ignoreNonKeyboardFocus: true,
    }"
  >
    <router-view />
  </UApp>
</template>

<style scoped></style>
