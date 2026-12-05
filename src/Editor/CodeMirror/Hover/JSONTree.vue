<script setup lang="ts">
import { computed, ref } from "vue";

const props = defineProps<{ kv: any; collapsed: boolean }>();

const isNull = computed(() => props.kv === null);
const isUndefined = computed(() => props.kv === undefined);
const isObject = computed(() => typeof props.kv === "object");
const isArray = computed(() => Array.isArray(props.kv));
const keys = computed(() => Object.keys(props.kv));

const c = ref(props.collapsed);
</script>

<template>
  <div class="font-mono text-sm">
    <div class="" v-if="isNull">null</div>
    <div class="" v-else-if="isUndefined">undefined</div>
    <div class="" v-else-if="isArray">array</div>
    <div class="flex flex-col gap-2" v-else-if="isObject">
      <div v-for="key in keys">
        <div class="flex flex-row">
          <button
            class="flex flex-row items-center justify-center"
            @click="c = !c"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                v-if="c"
                fill-rule="evenodd"
                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                clip-rule="evenodd"
              ></path>
              <path
                v-if="!c"
                fill-rule="evenodd"
                d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                clip-rule="evenodd"
              ></path>
            </svg>
            {{ key }}
          </button>
          <JSONTree :collapsed="true" :kv="props.kv[key]" v-if="!c"></JSONTree>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped></style>
