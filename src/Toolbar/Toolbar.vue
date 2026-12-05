<script setup lang="ts">
import { watch, ref, computed, unref } from "vue";
import { useWindowChrome } from "@/App/composables/useWindowChrome";
import Menu from "./Menu.vue";
import { useToolbarStore } from "./useToolbar";
import { usePageStore } from "@/Pages/pageStore";
import { useChromeLayout } from "@/App/composables/useChromeLayout.ts";

const pageStore = usePageStore();
const showing = ref<string>();
const mouseLast = ref({ x: 0, y: 0 });
const mousemove = (e: MouseEvent) => {
  mouseLast.value = {
    x: e.clientX,
    y: e.clientY,
  };
};

function isInRect(rect: DOMRect, x: number, y: number) {
  return (
    x >= rect.x &&
    x <= rect.x + rect.width &&
    y >= rect.y &&
    y <= rect.y + rect.height
  );
}

watch(mouseLast, ({ x, y }) => {
  for (const button of menusRef.value!) {
    const el = button!.$el as HTMLDivElement;
    const menuName = button!.name;
    const buttonRect = el.getBoundingClientRect();
    if (!buttonRect) {
      continue;
    }
    if (isInRect(buttonRect, x, y)) {
      toolbarStore.setActive(menuName, 0);
      return;
    }
  }
});

const toolbarStore = useToolbarStore();
watch(showing, () => {
  toolbarStore.clear();
});
const { isStandalone } = useWindowChrome();

const menusRef = ref();

const visibleMenus = computed(() => {
  return toolbarStore.menus.filter((m) => {
    if (m === "spacer") {
      return true;
    }
    if (m.menu) {
      return !!m.menu.length;
    }
    return true;
  });
});

const share = () => {
  // @ts-ignore
  pageStore.activePageState!.exportDialogShowing = true;
};

const { isWco } = useWindowChrome();
</script>

<template>
  <div
    class="flex flex-row text-sm dark:bg-zinc-700/50 bg-white dark:border-zinc-700 border-zinc-300 select-none"
    :class="{
      'border-t': visibleMenus.length && isStandalone,
      hidden: isWco,
      flex: !isWco,
    }"
  >
    <template v-for="menu in visibleMenus">
      <span v-if="menu === 'spacer'" class="w-1"></span>
      <Menu
        v-else
        :menu="unref(menu)"
        @mousemove="mousemove"
        ref="menusRef"
      ></Menu>
    </template>
  </div>
</template>

<style scoped></style>
