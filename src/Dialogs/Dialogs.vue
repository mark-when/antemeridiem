<script setup lang="ts">
import JumpToRangeDialog from "@/Jump/JumpToRangeDialog.vue";
import ExportDialog from "@/Export/ExportDialog.vue";
import NewEventDialog from "@/NewEvent/NewEventDialog.vue";
import FilterDialog from "@/Drawer/ViewSettings/Tags/FilterDialog.vue";
</script>

<template>
  <JumpToRangeDialog />
  <ExportDialog></ExportDialog>
  <NewEventDialog></NewEventDialog>
  <FilterDialog />
</template>

<style scoped></style>
