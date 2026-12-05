<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from "vue";

const props = defineProps<{
  modelValue: boolean;
  error?: { title: string; message: string };
}>();

const emit = defineEmits<{
  (event: "update:modelValue", v: boolean): void;
  (event: "clearError"): void;
}>();

const dialog = ref<HTMLDialogElement>();
const closing = ref(false);

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      dialog.value?.showModal();
    } else {
      closing.value = true;
      setTimeout(() => {
        closing.value = false;
        dialog.value?.close();
        nextTick(() => {
          const sb = document.getElementsByClassName("tsb");
          (sb.item(0) as HTMLDivElement)?.focus();
        });
        close();
        emit("clearError");
        // 90 seems to help prevent flashing
      }, 90);
    }
  }
);

const close = () => {
  emit("update:modelValue", false);
};

const click = (e: MouseEvent | TouchEvent) => {
  const target =
    e instanceof MouseEvent
      ? (e.target as HTMLElement)
      : (e.touches[0]?.target as HTMLElement);
  if (target.nodeName === "DIALOG" && target === dialog.value) {
    close();
  }
};

const keydown = (e: KeyboardEvent) => {
  if (e.key === "Escape") {
    e.preventDefault();
    close();
  }
};

onMounted(() => {
  if (props.modelValue) {
    dialog.value?.showModal();
  }
});
</script>

<template>
  <dialog
    ref="dialog"
    class="lg:shadow-md flex-col p-0 bg-orange-50 dark:bg-orange-900 dark:text-zinc-50 text-zinc-800 shadow-orange-500/25 dark:shadow-zinc-900/75 md:border-2 border-orange-200 dark:border-orange-800 text-start"
    :class="{ closing }"
    @click.capture="click"
    @keydown.stop="keydown"
  >
    <header class="flex flex-row">
      <div
        class="ml-2 p-2 flex flex-row items-center dark:text-white text-zinc-800 font-bold w-full gap-2"
      >
        <div
          class="rounded-full bg-orange-200 text-orange-800 border-orange-700 border-2"
        >
          <svg
            class="h-4 w-4 p-px"
            focusable="false"
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <circle cx="12" cy="19" r="2"></circle>
            <path d="M10 3h4v12h-4z"></path>
          </svg>
        </div>
        <span class="text-base">{{ error?.title }}</span>
      </div>
      <button
        class="ml-auto rounded-sm bg-zinc-200 dark:bg-zinc-700 dark:hover:bg-zinc-600 hover:bg-zinc-300 dark:text-white p-1 m-2"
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
    </header>
    <div
      class="rounded-b h-full lg:h-auto whitespace-pre px-4 font-bold text-sm"
    >
      {{ error?.message }}
    </div>
    <div class="flex flex-row w-full p-2">
      <!--v-if-->
      <div class="flex flex-row ml-auto">
        <button
          @click="close"
          class="rounded-sm px-2 dark:bg-theme-200 bg-theme-100 text-theme-800 font-bold ml-2 flex flex-row items-center justify-center text-base"
          role="submit"
        >
          OK
        </button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
@reference "../index.css"
dialog::backdrop {
  @apply bg-transparent;
  animation: fade-in 0.1s;
  animation-timing-function: ease-in-out;
  backdrop-filter: blur(0.7px);
}

@media (min-width: 1024px) {
  dialog {
    @apply rounded;
    max-height: 60%;
  }
}
@media (max-width: 1023px) {
  dialog {
    max-height: 100vh;
    max-width: 100vw;
    width: 100vw;
    height: calc(100% - env(safe-area-inset-bottom, 0px));
  }
  dialog[open] {
    margin-top: 0;
  }
}

dialog {
  min-width: calc(min(400px, 100%));
  animation: fade-in-scale 0.1s;
  animation-timing-function: ease-in-out;
  opacity: 0;
}

dialog.closing::backdrop {
  animation: fade-out 0.1s;
}
dialog.closing {
  display: flex;
  animation: fade-out-scale 0.1s;
}
dialog[open] {
  display: flex;
  opacity: 1;
  scale: 1;
}
dialog:not([open]) {
  opacity: 0;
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
