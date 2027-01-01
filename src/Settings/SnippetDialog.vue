<script setup lang="ts">
import Dialog from "@/Dialog/Dialog.vue";
import DialogPrimaryButton from "@/Dialog/DialogPrimaryButton.vue";
import DialogSecondaryButton from "@/Dialog/DialogSecondaryButton.vue";
import { computed, nextTick, watch, ref } from "vue";

const props = defineProps<{
  modelValue: boolean;
  prefix?: string;
  template?: string;
  overwrite?: string;
}>();

const emits = defineEmits<{
  (event: "update:modelValue", visible: boolean): void;
  (
    event: "saveSnippet",
    prefix: string,
    template: string,
    overwrite?: string
  ): void;
}>();

const prefixInput = ref<HTMLInputElement>();
const prefix = ref<string>();
const template = ref<string>();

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
      prefixInput.value?.focus();
    });
  }
});

const reset = () => {
  prefix.value = props.prefix;
  template.value = props.template;
};

const save = () => {
  if (!prefix.value || !template.value) {
    return;
  }
  emits("saveSnippet", prefix.value, template.value, props.overwrite);
  dialogShowing.value = false;
};
</script>

<template>
  <Dialog v-model="dialogShowing">
    <template #header>
      <div
        class="p-mw-dialog flex flex-row items-center text-mw-text text-sm font-bold"
      >
        Snippet
      </div></template
    >
    <form class="w-full flex px-mw-dialog pb-mw-dialog flex-col gap-2" @submit.prevent="save">
      <input
        ref="prefixInput"
        type="text"
        placeholder="prefix"
        v-model="prefix"
        class="w-full py-1 px-2 rounded-sm outline-hidden bg-mw-elevated border border-mw-border font-bold text-mw-text font-mono text-sm"
        required
      />
      <input
        type="text"
        placeholder="template"
        v-model="template"
        class="w-full py-1 px-2 rounded-sm outline-hidden bg-mw-elevated border border-mw-border font-bold text-mw-text font-mono text-sm"
        required
      />
      <div class="flex flex-row mt-2 gap-2">
        <DialogSecondaryButton @click.prevent="dialogShowing = false">
          Cancel
        </DialogSecondaryButton>
        <DialogPrimaryButton :disabled="!prefix || !template">
          Save
        </DialogPrimaryButton>
      </div>
    </form></Dialog
  >
</template>

<style scoped></style>
