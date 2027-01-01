<script setup lang="ts">
import { getOptionalDocumentCatalog } from "@/Documents/documentHost";
import NamedDraftItem from "@/Menu/Drafts/NamedDraftItem.vue";
import { useDraftsStore } from "@/Storage/draftsStore";
import OverflowShadowContainer from "@/utilities/OverflowShadowContainer2.vue";
import { productUi } from "@/ProductPackages/productComposition";
import { computed } from "vue";

const draftsStore = useDraftsStore();

const numDrafts = computed(() => draftsStore.drafts?.length || 0);
const numCloud = computed(() =>
  productUi.cloudDocuments ? (getOptionalDocumentCatalog()?.documents()?.length ?? 0) : 0,
);
const numShared = computed(() =>
  productUi.sharedDocuments ? (getOptionalDocumentCatalog()?.sharedDocumentCount() ?? 0) : 0,
);
const hasAny = computed(
  () => numDrafts.value || numCloud.value || numShared.value,
);
</script>

<template>
  <div class="flex flex-col" v-if="hasAny">
    <p class="py-0 px-4 font-medium text-sm text-mw-text-muted">Recent</p>
    <div class="grid md:grid-cols-2 gap-2 md:gap-4">
      <div class="flex flex-col self-start md:max-h-80" v-if="numDrafts">
        <div class="flex px-4 font-medium py-1 text-sm">Offline</div>
        <OverflowShadowContainer :inner-div-classes="'flex flex-col'">
          <NamedDraftItem
            :active="false"
            :secondary="false"
            :days="namedDraft"
            v-for="namedDraft in draftsStore.drafts"
          />
        </OverflowShadowContainer>
      </div>
      <div
        class="flex flex-col self-start md:max-h-80"
        v-if="numCloud && productUi.cloudDocuments"
      >
        <div class="flex px-4 font-medium py-1 text-sm">Shared</div>
        <OverflowShadowContainer :inner-div-classes="'flex flex-col'">
          <component :is="productUi.cloudDocuments" />
        </OverflowShadowContainer>
      </div>
      <div
        class="flex flex-col self-start md:max-h-80"
        v-if="numShared && productUi.sharedDocuments"
      >
        <div class="flex px-4 font-medium py-1 text-sm">Shared with you</div>
        <OverflowShadowContainer :inner-div-classes="'flex flex-col'">
          <component :is="productUi.sharedDocuments" />
        </OverflowShadowContainer>
      </div>
    </div>
  </div>
</template>

<style scoped></style>
