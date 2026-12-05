<script setup lang="ts">
import { ref, computed } from "vue";

const props = defineProps<{
  properties?: Record<string, any>;
  nested?: boolean;
}>();

// Track which nested property tables are open
const openTables = ref<Set<string>>(new Set());

const toggleTable = (key: string) => {
  if (openTables.value.has(key)) {
    openTables.value.delete(key);
  } else {
    openTables.value.add(key);
  }
};

const isObject = (value: any): boolean => {
  return value !== null && typeof value === "object" && !Array.isArray(value);
};

const isArray = (value: any): boolean => {
  return Array.isArray(value);
};

const formattedValue = (value: any): string => {
  if (value === null || value === undefined) {
    return "-";
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.length ? `[${value.length} items]` : "[]";
  }
  if (isObject(value)) {
    return "{...}";
  }
  return String(value);
};
</script>

<template>
  <div
    :class="['properties-table', { 'nested-table': nested }]"
    v-if="properties && Object.keys(properties).length > 0"
  >
    <table class="w-full border-collapse text-xs text-zinc-500 dark:text-zinc-400 px-3">
      <tbody>
        <template v-for="(value, key) in properties" :key="key">
          <tr
            class="property-row border-t dark:border-zinc-700 border-zinc-200"
            :class="{
              'cursor-pointer':
                isObject(value) || (isArray(value) && value.length > 0),
            }"
            @click="toggleTable(key)"
          >
            <td class="py-1 pr-2 align-top">
              <div class="flex items-center">
                <span class="font-medium px-1">{{ key }}</span>
              </div>
            </td>
            <td class="py-1 align-top">
              <template v-if="isObject(value) || isArray(value)">
                <span class="text-zinc-500 dark:text-zinc-400">{{
                  formattedValue(value)
                }}</span>
              </template>
              <template v-else>
                {{ formattedValue(value) }}
              </template>
            </td>
          </tr>
          <tr v-if="(isObject(value) || isArray(value)) && openTables.has(key)">
            <td colspan="2" class="p-0">
              <div class="pl-4 pr-0">
                <PropertiesTable
                  :properties="
                    isArray(value)
                      ? Object.fromEntries(
                          value.map((item: any, i: number) => [`[${i}]`, item])
                        )
                      : value
                  "
                  :nested="true"
                />
              </div>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
  <div v-else-if="nested" class="text-zinc-500 dark:text-zinc-400 pl-3 py-1">
    Empty object
  </div>
</template>

<style scoped>
.properties-table {
  width: 100%;
}

.nested-table {
  background-color: rgba(0, 0, 0, 0.02);
  border-radius: 0.25rem;
}

.dark .nested-table {
  background-color: rgba(255, 255, 255, 0.02);
}

.toggle-button {
  color: rgba(100, 100, 100, 0.8);
  display: flex;
  align-items: center;
}

.dark .toggle-button {
  color: rgba(200, 200, 200, 0.8);
}

.property-row:hover {
  background-color: rgba(0, 0, 0, 0.01);
}

.dark .property-row:hover {
  background-color: rgba(255, 255, 255, 0.01);
}
</style>
