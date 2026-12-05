<script setup lang="ts">
import { ref, watch, nextTick, mergeProps } from "vue";

const props = defineProps<{ images: string[] }>();

const dialog = ref<HTMLDialogElement>();
const closing = ref(false);
const open = ref(false);

watch(
  () => props.images,
  (images) => {
    if (images.length) {
      open.value = true;
    }
  }
);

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
        (sb.item(0) as HTMLDivElement)?.focus();
      });
      // 90 seems to help prevent flashing
    }, 90);
  }
});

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
    close();
  }
};
</script>

<template>
  <dialog ref="dialog" @click.capture="click" @keydown.stop="keydown">
    <div class="flex flex-row items-center">
      <img v-for="i in images" :src="i" />
    </div>
  </dialog>
</template>

<style scoped>
@reference "../index.css";

dialog::backdrop {
  @apply bg-transparent;
  animation: fade-in 0.1s;
  animation-timing-function: ease-in-out;
  backdrop-filter: blur(0.7px);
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
