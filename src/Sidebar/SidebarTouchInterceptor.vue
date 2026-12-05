<script setup lang="ts">
import { useSidebarStore } from "./sidebarStore";
import { nextTick, onMounted, ref } from "vue";

const sidebarStore = useSidebarStore();

const interceptor = ref<HTMLDivElement>();
const fakeScroller = ref<HTMLDivElement>();

const startX = ref(0);
const startY = ref(0);

const lastX = ref(0);
const lastY = ref(0);

let scrolling = false;
let scrollTimeout: number;
let isClosing = false;

const realSidebarScrollHeight = ref(0);
onMounted(() => {
  setTimeout(() => {
    setScrollHeight();
    const st = document.getElementById("sidebarPanel")?.scrollTop;
    setTimeout(() => {
      fakeScroller.value && (fakeScroller.value.scrollTop = st!);
    }, 0);
  }, 0);
});

function setScrollHeight() {
  realSidebarScrollHeight.value =
    document.getElementById("sidebarPanel")?.scrollHeight ?? 0;
}

const touchstart = (e: TouchEvent) => {
  if (!startX.value && !startY.value) {
    startX.value = e.touches[0].clientX;
    startY.value = e.touches[0].clientY;
    lastX.value = startX.value;
    lastY.value = startY.value;
  }
};

const touchmove = (e: TouchEvent) => {
  lastX.value = e.touches[0].clientX;
  lastY.value = e.touches[0].clientY;
  if (!scrolling) {
    // console.log(lastX.value, lastY.value);
  }
};

const click = (e: MouseEvent) => {
  const elements = document.elementsFromPoint(e.clientX, e.clientY);
  const isOverSidebar = elements.some((e) => {
    return e.id === "sidebarPanel";
  });
  if (!isOverSidebar) {
    sidebarStore.setVisible(false);
    e.preventDefault();
    e.stopPropagation();
  } else {
    while (elements.length) {
      const el = elements.shift();
      if (el === interceptor.value) {
        break;
      }
    }
    const underneath = elements.shift();
    const click = new MouseEvent("click", {
      metaKey: e.metaKey,
      which: e.which,
      view: window,
      bubbles: true,
      cancelable: false,
    });
    underneath?.dispatchEvent(click);
    nextTick(() => setScrollHeight());
  }
};

const touchend = (e: TouchEvent) => {
  if (
    Math.abs(startX.value - lastX.value) <= 1 &&
    Math.abs(startY.value - lastY.value) <= 1
  ) {
    const elements = document.elementsFromPoint(lastX.value, lastY.value);
    const isOverSidebar = elements.some((e) => {
      return e.id === "sidebarPanel";
    });
    if (!isOverSidebar) {
      sidebarStore.setVisible(false);
      e.preventDefault();
      e.stopPropagation();
    } else {
      while (elements.length) {
        const el = elements.shift();
        if (el === interceptor.value) {
          break;
        }
      }
      const underneath = elements.shift();
      const click = new MouseEvent("click", {
        view: window,
        bubbles: true,
        cancelable: false,
      });
      underneath?.dispatchEvent(click);
      nextTick(() => setScrollHeight());
    }
  }
  startX.value = 0;
  startY.value = 0;
  lastX.value = 0;
  lastY.value = 0;
};

const scroll = (e: Event) => {
  scrolling = true;
  if (scrollTimeout) {
    clearInterval(scrollTimeout);
  }
  scrollTimeout = window.setTimeout(() => {
    scrolling = false;
  }, 150);
  document.getElementById("sidebarPanel")!.scrollTop =
    fakeScroller.value!.scrollTop;
};

const contextmenu = (e: MouseEvent) => {
  const elements = document.elementsFromPoint(e.clientX, e.clientY);
  const isOverSidebar = elements.some((e) => {
    return e.id === "sidebarPanel";
  });
  if (isOverSidebar) {
    while (elements.length) {
      const el = elements.shift();
      if (el === interceptor.value) {
        break;
      }
    }
    const underneath = elements.shift();
    const click = new MouseEvent("contextmenu", {
      view: window,
      bubbles: true,
      cancelable: false,
      clientX: e.clientX,
      clientY: e.clientY,
    });
    underneath?.dispatchEvent(click);
    nextTick(() => setScrollHeight());
    e.preventDefault();
  }
};
</script>

<template>
  <div
    ref="interceptor"
    class="absolute top-0 right-0 bottom-0 z-10"
    style="left: 41px"
    @touchstart.passive="touchstart"
    @touchmove.passive="touchmove"
    @touchend="touchend"
    @click="click"
    @contextmenu="contextmenu"
  >
    <div
      ref="fakeScroller"
      class="fakeScroller overflow-scroll h-full noScrollBar"
      @scroll="scroll"
      :style="{
        width: `${sidebarStore.width}px`,
      }"
    >
      <div
        class="w-full"
        :style="{
          height: `${realSidebarScrollHeight}px`,
        }"
      ></div>
    </div>
  </div>
</template>

<style scoped></style>
