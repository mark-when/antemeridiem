<script setup lang="ts">
import Dialog from "@/Dialog/Dialog.vue";
import DialogPrimaryButton from "@/Dialog/DialogPrimaryButton.vue";
import DialogSecondaryButton from "@/Dialog/DialogSecondaryButton.vue";
import { computed, nextTick, watch, ref } from "vue";

const props = defineProps<{
  modelValue: boolean;
  k?: string;
  v?: string | number;
  overwrite?: string;
  title: string;
  keyPlaceholder: string;
  valuePlaceholder: string;
}>();

const emits = defineEmits<{
  (event: "update:modelValue", visible: boolean): void;
  (event: "save", k: string, v: string | number, overwrite?: string): void;
}>();

const keyInput = ref<HTMLInputElement>();
const k = ref<string>();
const v = ref<string | number>();

const dialogShowing = computed({
  get() {
    return props.modelValue;
  },
  set(v) {
    emits("update:modelValue", v);
  },
});

watch(dialogShowing, (showing) => {
  if (showing) {
    reset();
    nextTick(() => {
      keyInput.value?.focus();
    });
  }
});

const reset = () => {
  k.value = props.k;
  v.value = props.v;
};

const save = () => {
  if (!k.value || !v.value) {
    return;
  }
  emits("save", k.value, v.value, props.overwrite);
  dialogShowing.value = false;
};
</script>

<template>
  <Dialog v-model="dialogShowing">
    <template #header>
      <div
        class="px-mw-dialog-double py-mw-dialog flex flex-row items-center text-mw-text text-sm font-bold"
      >
        {{ title }}
      </div></template
    >
    <form class="w-full flex px-mw-dialog pb-mw-dialog flex-col gap-2" @submit.prevent="save">
      <input
        ref="prefixInput"
        type="text"
        :placeholder="keyPlaceholder"
        v-model="k"
        class="w-full py-1 px-2 rounded-sm outline-hidden bg-mw-elevated border border-mw-border font-bold text-mw-text font-mono text-sm"
        required
      />
      <input
        type="text"
        :placeholder="valuePlaceholder"
        v-model="v"
        class="w-full py-1 px-2 rounded-sm outline-hidden bg-mw-elevated border border-mw-border font-bold text-mw-text font-mono text-sm"
        required
      />
      <div class="px-2">
        <slot :valueValue="v"></slot>
      </div>
      <div class="flex flex-row mt-2 gap-2">
        <DialogSecondaryButton
          @click.prevent="dialogShowing = false"
          class="ml-auto"
        >
          Cancel
        </DialogSecondaryButton>
        <DialogPrimaryButton :disabled="!k || !v"> Save </DialogPrimaryButton>
      </div>
    </form></Dialog
  >
</template>

<style scoped></style>
