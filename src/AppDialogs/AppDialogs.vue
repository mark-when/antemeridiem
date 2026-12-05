<script setup lang="ts">
import SettingsDialog from "@/Settings/SettingsDialog.vue";
import OpenDialog from "@/Storage/OpenDialog.vue";
import { useStorageStore } from "@/Storage/storageStore";
import NewDraftDialog from "@/Storage/NewDraftDialog.vue";
import { productUi } from "@/ProductPackages/productComposition";
import { useShareStore } from "./shareStore";
import Commands from "@/CommandPalette/CommandPalette.vue";

const storageStore = useStorageStore();
const shareStore = useShareStore();
</script>

<template>
  <SettingsDialog></SettingsDialog>
  <OpenDialog v-lazy-show="storageStore.showingOpenDialog"></OpenDialog>
  <NewDraftDialog></NewDraftDialog>
  <component :is="productUi.signInDialog" v-if="productUi.signInDialog" />
  <component
    :is="productUi.shareDialog"
    v-if="productUi.shareDialog"
    v-model="shareStore.showingDialog"
    :is-new="shareStore.isNew"
  ></component>
  <component :is="productUi.calendarDialog" v-if="productUi.calendarDialog" />
  <Commands></Commands>
</template>

<style scoped></style>
