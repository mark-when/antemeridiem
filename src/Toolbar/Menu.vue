<script setup lang="ts">
import { computed, unref } from "vue";
import type { MenuType } from "./menu";
import ToolbarMenu from "./ToolbarMenu.vue";
import MenuOption from "@/Toolbar/MenuOption.vue";
import MenuSpacer from "@/Toolbar/MenuSpacer.vue";
import { useToolbarStore } from "./useToolbar";

const props = defineProps<{ menu: Exclude<MenuType, "spacer"> }>();

const toolbarStore = useToolbarStore();
const setActive = () => toolbarStore.setActive(unref(props.menu.name), 0);
const isActive = computed(() => {
  return toolbarStore.active[0] === props.menu.name;
});

const hasSubmenu = computed(() => {
  return (unref(props.menu.menu) ?? []).length > 0;
});

const submenuItems = computed<MenuType[]>(() => unref(props.menu.menu) ?? []);

const active = computed({
  get() {
    return isActive.value;
  },
  set(v) {
    v
      ? toolbarStore.setActive(unref(props.menu.name), 0)
      : toolbarStore.setInactive(unref(props.menu.name), 0);
  },
});

defineExpose({
  name: props.menu.name,
});

const emit = defineEmits<{ (event: "mousemove", e: MouseEvent): void }>();
const mousemove = (e: MouseEvent) => {
  if (isActive.value) {
    emit("mousemove", e);
  }
};

const subMenuCheckable = computed(() => {
  return (
    unref(props.menu.menu)?.some(
      (item) => item !== "spacer" && item.checked !== undefined
    ) || false
  );
});
</script>

<template>
  <div class="flex flex-col">
    <button
      @click="setActive"
      class="md:px-[clamp(0px,var(--mw-toolbar-padding-x),1.5rem)] md:h-(--toolbar-height) md:py-0 px-3 py-2 gap-1 flex flex-row items-center disabled:text-mw-text-muted/60 hover:bg-mw-hover"
      :class="{
        'bg-mw-hover': isActive,
      }"
    >
      <span>{{ menu.name }}</span>
    </button>
    <div>
      <ToolbarMenu
        class="select-none"
        v-if="hasSubmenu"
        v-show="active"
        :level="1"
        v-model="active"
        @mousemove="mousemove"
      >
        <template v-for="item in submenuItems">
          <MenuSpacer v-if="item === 'spacer'"></MenuSpacer>
          <MenuOption
            v-else
            :menu="item as Exclude<MenuType, 'spacer'>"
            :level="1"
            :padForCheckmark="subMenuCheckable"
          >
          </MenuOption>
        </template>
      </ToolbarMenu>
    </div>
  </div>
</template>

<style scoped></style>
