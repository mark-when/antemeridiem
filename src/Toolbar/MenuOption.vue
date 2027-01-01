<script setup lang="ts">
import { computed, unref, watch } from "vue";
import type { LinkMenuItem, MenuItem, MenuType } from "./menu";
import SubMenuVue from "./SubMenu.vue";
import MenuOption from "@/Toolbar/MenuOption.vue";
import MenuSpacer from "./MenuSpacer.vue";
import { useToolbarStore } from "./useToolbar";

const props = defineProps<{
  menu: Exclude<MenuType, "spacer">;
  level: number;
  padForCheckmark: boolean;
}>();

const toolbarStore = useToolbarStore();
const setActive = () => {
  if (!disabled.value) {
    toolbarStore.setActive(unref(props.menu.name), props.level);
  } else {
    toolbarStore.clearLevel(props.level);
  }
};

const isActive = computed(() => {
  return toolbarStore.active[props.level] === props.menu.name;
});

const submenuItems = computed<MenuType[]>(() => unref(props.menu.menu) ?? []);

const hasSubmenu = computed(() => {
  return submenuItems.value.length > 0;
});

const click = () => {
  const action = props.menu;
  if (action.action && !disabled.value) {
    const res = action.action();
    if (res !== false) {
      toolbarStore.clear();
    }
  }
};

const disabled = computed(() => {
  if (typeof props.menu.disabled === "undefined") {
    return false;
  }
  return props.menu.disabled;
});

const subMenuCheckable = computed(() => {
  return (
    unref(props.menu.menu)?.some(
      (item) => item !== "spacer" && item.checked !== undefined
    ) || false
  );
});

const checked = computed(() => unref(props.menu.checked));
</script>

<template>
  <a
    class="flex flex-row md:py-mw-menu-y py-1 px-mw-menu-x cursor-default whitespace-nowrap items-center gap-2 relative mx-1 rounded-xs"
    :class="{
      'hover:bg-mw-accent hover:text-mw-text-on-accent': !disabled,
      'text-mw-text-muted/60': disabled,
    }"
    @mouseenter="setActive"
    target="_blank"
    :href="(menu as LinkMenuItem).link"
    v-if="!!(menu as LinkMenuItem).link"
    >{{ menu.name
    }}<svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      class="h-3 w-3 ml-auto"
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2"
        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
      ></path></svg
  ></a>
  <button
    v-else
    class="flex flex-row md:py-mw-menu-y py-1 px-mw-menu-x cursor-default whitespace-nowrap items-center gap-1 relative mx-1 rounded-xs"
    :class="{
      'bg-mw-accent text-mw-text-on-accent': isActive,
      'hover:bg-mw-accent hover:text-mw-text-on-accent': !disabled,
      'text-mw-text-muted/60': disabled,
    }"
    @mouseenter="setActive"
    @click.stop="click"
  >
    <svg
      v-if="checked"
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="3"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="h-3 w-3"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
    <div class="h-3 w-3" v-else-if="padForCheckmark"></div>
    {{ menu.name }}
    <div class="flex flex-row items-center ml-auto gap-1">
      <svg
        v-if="hasSubmenu"
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="3"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="h-3 w-3"
      >
        <path d="m9 18 6-6-6-6"></path>
      </svg>
    </div>
    <div class="absolute left-[95%] -top-1" v-show="isActive" v-if="hasSubmenu">
      <SubMenuVue>
        <template v-for="item in submenuItems">
          <MenuSpacer v-if="item === 'spacer'"></MenuSpacer>
          <MenuOption
            v-else
            :menu="item as Exclude<MenuType, 'spacer'>"
            :level="level + 1"
            :padForCheckmark="subMenuCheckable"
          ></MenuOption>
        </template>
      </SubMenuVue>
    </div>
  </button>
</template>

<style scoped></style>
