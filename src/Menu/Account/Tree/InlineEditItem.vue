<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import FileIcon from "./FileIcon.vue";

const props = defineProps<{
  ui: any;
  placeholder?: string;
  error?: boolean;
  mdMwOnly?: boolean;
}>();

const inputModel = defineModel<string>("input", { default: "" });
const extension = defineModel<".mw" | ".md">("extension", { default: ".mw" });

const emit = defineEmits<{
  (e: "commit"): void;
  (e: "cancel"): void;
}>();

const inputRef = ref<HTMLInputElement>();

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Enter") {
    event.preventDefault();
    event.stopPropagation();
    emit("commit");
  } else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    emit("cancel");
  } else if (
    event.key === "ArrowLeft" ||
    event.key === "ArrowRight" ||
    event.key === "ArrowUp" ||
    event.key === "ArrowDown" ||
    event.key === "Home" ||
    event.key === "End" ||
    event.key === "PageUp" ||
    event.key === "PageDown"
  ) {
    event.stopPropagation();
  } else if (event.key === "Tab" && props.mdMwOnly) {
    event.stopPropagation();
    event.preventDefault();
    toggleExtension();
  }
};

const toggleExtension = () => {
  extension.value = extension.value === ".md" ? ".mw" : ".md";
};

const onBlur = () => emit("cancel");

watch(
  inputModel,
  (v) => {
    if (v.endsWith(".mw")) {
      extension.value = ".mw";
    } else if (v.endsWith(".md")) {
      extension.value = ".md";
    }
  },
  { immediate: true },
);

watch(extension, (ext) => {
  const v = inputModel.value;
  if (ext === ".md" && v.endsWith(".mw")) {
    inputModel.value = v.substring(0, v.length - 1) + "d";
  } else if (ext === ".mw" && v.endsWith(".md")) {
    inputModel.value = v.substring(0, v.length - 1) + "w";
  }
});

onMounted(() => {
  requestAnimationFrame(() => {
    inputRef.value?.focus();
    inputRef.value?.select();
  });
});
</script>

<template>
  <li :class="ui.item({ class: 'text-sm' })">
    <div
      :class="
        ui.link({
          class: [
            'py-[0.2rem] flex items-center gap-1.5 w-full dark:bg-zinc-800 bg-zinc-200 rounded outline',
            props.error
              ? 'outline-red-500 text-red-700 dark:outline-red-400 dark:text-red-200'
              : 'outline-transparent',
          ].join(' '),
        })
      "
    >
      <button v-if="mdMwOnly" class="flex items-center justify-center">
        <FileIcon :file-type="extension"></FileIcon>
      </button>
      <input
        ref="inputRef"
        :value="inputModel"
        :class="[
          'flex-1 bg-transparent outline-none text-sm min-w-0',
          props.error
            ? 'text-red-700 dark:text-red-200 placeholder:text-red-400'
            : '',
        ]"
        :placeholder="props.placeholder || 'Name'"
        @input="inputModel = ($event.target as HTMLInputElement).value"
        @keydown="onKeydown"
        @blur="onBlur"
      />
      <button
        class="flex flex-row gap-1 items-center px-1 justify-center"
        @click.prevent="toggleExtension"
        v-if="mdMwOnly"
      >
        .m{{ extension === ".md" ? "d" : "w"
        }}<UKbd size="sm" class="my-px">TAB</UKbd>
      </button>
    </div>
  </li>
</template>
