<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    dismissable?: boolean;
    overflow?: "scroll" | "visible";
    isMobileSheet?: boolean;
    hideHeader?: boolean;
  }>(),
  {
    modelValue: false,
    dismissable: true,
    overflow: "scroll",
    isMobileSheet: false,
    hideHeader: false,
  }
);
const emit = defineEmits<{
  (event: "update:modelValue", open: boolean): void;
  (event: "closed"): void;
}>();
const dialog = ref<HTMLDialogElement>();
const closing = ref(false);

const open = computed({
  get() {
    return props.modelValue;
  },
  set(isOpen) {
    emit("update:modelValue", isOpen);
  },
});

watch(open, (open) => {
  if (open) {
    dialog.value?.showModal();
  } else {
    closing.value = true;
    setTimeout(() => {
      closing.value = false;
      dialog.value?.close();
      nextTick(() => {
        const sb = document.getElementsByClassName("tsb");
        (sb.item(0) as HTMLDivElement)?.parentElement?.focus();
      });
      emit("closed");
      // 90 seems to help prevent flashing
    }, 100);
  }
});

const close = () => {
  if (props.dismissable) {
    open.value = false;
  }
};

const click = (e: MouseEvent | TouchEvent) => {
  const target =
    e instanceof MouseEvent
      ? (e.target as HTMLElement)
      : (e.touches[0].target as HTMLElement);
  if (target.nodeName === "DIALOG" && target === dialog.value) {
    close();
  }
};

const keydown = (e: KeyboardEvent) => {
  if (e.key === "Escape") {
    e.preventDefault();
    if (props.dismissable) {
      close();
    }
  }
};

onMounted(() => {
  if (open.value) {
    dialog.value?.showModal();
  }
});
</script>

<template>
  <dialog
    ref="dialog"
    class="lg:shadow-xl flex-col p-0 bg-white dark:bg-zinc-950 dark:text-zinc-50 text-zinc-800 shadow-zinc-500/25 dark:shadow-zinc-900/75 lg:border-2 border-zinc-100 dark:border-zinc-800 lg:rounded-lg"
    :class="{
      closing,
      'overflow-visible': overflow === 'visible',
      isMobileSheet,
    }"
    @click.capture="click"
    @keydown.stop="keydown"
  >
    <header class="flex flex-row draggable select-none" v-if="!hideHeader">
      <slot name="header"></slot>
      <button
        v-if="dismissable"
        class="ml-auto p-1 m-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 active:text-zinc-800 dark:active:text-zinc-300 dark:text-zinc-400 text-zinc-600 rounded-sm"
        @click="close"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-5 w-5"
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fill-rule="evenodd"
            d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
            clip-rule="evenodd"
          ></path>
        </svg>
      </button>
      <!-- For maintaining same height as if we were dismissable -->
      <div class="py-1 my-2" v-else>
        <div class="h-5 w-0"></div>
      </div>
    </header>
    <slot
      :class="{
        'rounded-b h-full lg:h-auto': true,
        'overflow-visible': overflow === 'visible',
        'overflow-auto': overflow === 'scroll',
      }"
    ></slot>
  </dialog>
</template>

<style scoped>
@reference "../index.css";

@media (min-width: 1024px) {
  dialog {
    max-height: 70%;
    margin: auto;
  }
}
@media (max-width: 1023px) {
  dialog:not(.isMobileSheet) {
    max-height: 100vh;
    max-width: 100vw;
    width: calc(
      100% - env(safe-area-inset-left, 0px) - env(safe-area-inset-left, 0px)
    );
    height: calc(100% - env(safe-area-inset-bottom, 0px));

    &[open] {
      margin-top: 0;
    }

    header {
      width: env(titlebar-area-width, 100%);
      margin-left: env(titlebar-area-x, 0px);
    }
  }

  dialog.isMobileSheet {
    border-top-left-radius: 0.5rem;
    border-top-right-radius: 0.5rem;
    box-shadow:
      0 -5px 15px -3px rgb(0 0 0 / 0.1),
      0 -1px 6px -4px rgb(0 0 0 / 0.1);
    width: 100%;
    max-width: 100%;
    top: 100%;
    transform: translateY(-50%);
    animation: slide-in 0.5s;
    animation-timing-function: cubic-bezier(0.25, 1, 0.5, 1);
    padding-bottom: env(safe-area-inset-bottom, 0px);

    &.closing {
      animation: slide-out 0.5s;
      animation-timing-function: cubic-bezier(0.25, 1, 0.5, 1);
    }

    &::backdrop {
      @apply dark:bg-zinc-800/50 bg-zinc-300/50;
    }
  }
}

.dark {
  dialog {
    &::backdrop {
      @apply backdrop-brightness-50;
    }
  }
}

dialog {
  min-width: calc(min(400px, 100%));
  animation: fade-in-scale 0.15s;
  animation-timing-function: cubic-bezier(0.25, 1, 0.5, 1);
  opacity: 0;

  &::backdrop {
    @apply bg-transparent backdrop-brightness-75;
    animation: fade-in 0.15s;
    animation-timing-function: cubic-bezier(0.25, 1, 0.5, 1);
  }

  &.closing {
    display: flex;
    animation: fade-out-scale 0.15s;

    &::backdrop {
      animation: fade-out 0.15s;
    }
  }

  &[open] {
    display: flex;
    opacity: 1;
    scale: 1;
  }

  &:not([open]) {
    opacity: 0;
  }
}

@keyframes slide-in {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(-50%);
  }
}

@keyframes slide-out {
  from {
    transform: translateY(-50%);
  }
  to {
    transform: translateY(50%);
  }
}

@keyframes fade-out-scale {
  from {
    opacity: 1;
    scale: 1;
  }
  to {
    opacity: 0;
    scale: 0.95;
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes fade-in-scale {
  from {
    opacity: 0;
    scale: 0.95;
  }
  to {
    opacity: 1;
    scale: 1;
  }
}

@keyframes fade-out {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
</style>
