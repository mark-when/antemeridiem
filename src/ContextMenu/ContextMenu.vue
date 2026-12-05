<script setup lang="ts">
import { computed, onMounted, ref, watch, type StyleValue } from "vue";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    position?: { x: number; y: number };
  }>(),
  {
    modelValue: false,
  }
);
const emit = defineEmits<{
  (event: "update:modelValue", value: boolean): void;
}>();

const open = computed({
  get() {
    return props.modelValue;
  },
  set(v) {
    emit("update:modelValue", v);
  },
});
const dialog = ref<HTMLDialogElement>();
const dismiss = () => (open.value = false);

watch(open, (open) => {
  if (open) {
    dialog.value?.showModal();
  } else {
    dialog.value?.close();
  }
});

const click = (e: MouseEvent | TouchEvent) => {
  const target =
    e instanceof MouseEvent
      ? (e.target as HTMLElement)
      : (e.touches[0].target as HTMLElement);
  if (target.nodeName === "DIALOG" && target === dialog.value) {
    e.stopPropagation();
    dismiss();
  }
};

const keydown = (e: KeyboardEvent) => {
  if (e.key === "Escape") {
    e.preventDefault();
    dismiss();
  }
};

onMounted(() => {
  if (open.value) {
    dialog.value?.showModal();
  }
});

const parent = computed(() => dialog.value?.parentElement);
const positionStyle = computed<StyleValue>(() => {
  // We're explicitly watching open.value here so
  // we recalculate if need be
  open.value;
  const windowHeight = window.innerHeight;
  const windowWidth = window.innerWidth;

  if (props.position) {
    const { x, y } = props.position;
    let bottomUp = windowHeight - y < 300;
    let fromRight = windowWidth - x < 300;

    const p = {
      ...(bottomUp
        ? {
            bottom: `${windowHeight - y}px`,
          }
        : {
            top: `${y}px`,
          }),
      ...(fromRight
        ? { right: `${windowWidth - x}px` }
        : { left: `${x}px` }),
    };
    return p;
  }

  if (!parent.value) {
    return {
      position: "absolute",
      top: 0,
    };
  }
  const parentPosition = parent.value.getBoundingClientRect();

  let bottomUp = windowHeight - parentPosition.top < 300;
  let fromRight =
    windowWidth - parentPosition.left + parentPosition.width < 300;

  const p = {
    ...(bottomUp
      ? {
          bottom: `${
            windowHeight - (parentPosition.top + parentPosition.height)
          }px`,
        }
      : {
          top: `${parentPosition.top}px`,
        }),
    ...(fromRight
      ? { right: `${windowWidth - parentPosition.right}px` }
      : { left: `${parentPosition.left}px` }),
  };
  return p;
});
</script>

<template>
  <dialog
    ref="dialog"
    @click.capture="click"
    @keydown.stop="keydown"
    :style="positionStyle"
    class="bg-transparent"
  >
    <div
      class="flex dark:bg-zinc-950 bg-white text-zinc-600 font-semibold rounded p-1 border border-zinc-300 dark:border-zinc-700 text-sm shadow-sm flex-col dark:text-zinc-200 mb-1 mx-1 system-ui"
    >
      <slot></slot>
    </div>
  </dialog>
</template>

<style scoped>
@reference "../index.css";

dialog::backdrop {
  @apply bg-transparent;
}
dialog[open] {
  display: flex;
  opacity: 1;
  scale: 1;
}
dialog:not([open]) {
  opacity: 0;
}
</style>
