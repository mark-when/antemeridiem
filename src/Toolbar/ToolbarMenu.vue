<script setup lang="ts">
import { computed, onMounted, ref, watch, type StyleValue } from "vue";
import SubMenu from "./SubMenu.vue";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    x?: number;
    y?: number;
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

  if (props.x || props.y) {
    const { x = 0, y = 0 } = props;
    let bottomUp = windowHeight - y < 300;
    let fromRight = windowWidth - x < 300;

    const p = {
      ...(bottomUp
        ? {
            marginBottom: `${windowHeight - y}px`,
          }
        : {
            marginTop: `${y}px`,
          }),
      ...(fromRight
        ? { marginRight: `${windowWidth - x}px` }
        : { marginLeft: `${x}px` }),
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
          marginBottom: `${
            windowHeight - (parentPosition.top + parentPosition.height)
          }px`,
        }
      : {
          marginTop: `${parentPosition.top}px`,
        }),
    ...(fromRight
      ? { marginRight: `${windowWidth - parentPosition.right}px` }
      : { marginLeft: `${parentPosition.left}px` }),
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
    class="bg-transparent overflow-visible -left-1"
  >
    <SubMenu>
      <slot></slot>
    </SubMenu>
  </dialog>
</template>

<style scoped>
@reference "../index.css";

dialog::backdrop {
  @apply bg-transparent cursor-default;
}
dialog[open] {
  display: flex;
  opacity: 1;
  scale: 1;
  @apply cursor-default;
}
dialog:not([open]) {
  opacity: 0;
}
</style>
