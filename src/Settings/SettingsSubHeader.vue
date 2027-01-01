<script setup lang="ts">
import { productUi } from "@/ProductPackages/productComposition";

defineProps<{ paid: boolean }>();
</script>
<template>
  <div class="flex flex-row gap-1 items-center">
    <component
      :is="productUi.paidBadge"
      class="w-4 h-4"
      v-if="paid && productUi.paidBadge"
    />
    <h2 class="font-bold text-sm text-mw-text-secondary"><slot /></h2>
  </div>
</template>
