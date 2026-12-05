import { usePage } from "@/Pages/composables/usePage";
import { defineStore } from "pinia";
import { computed, onMounted, onUnmounted, ref } from "vue";

export type MenuOption = {
  title: string;
  onClick: () => void;
};

export const useContextMenuStore = defineStore("contextMenu", () => {
  const { codeMirror } = usePage()

  const position = ref();
  const options = ref<MenuOption[]>([]);
  const showing = computed(
    () => !!position.value && !!Object.keys(position.value).length
  );

  const dismiss = () => {
    position.value = undefined;
    options.value = [];
  };

  const gutterContextMenuOptions: MenuOption[] = [
    { title: "Collapse all", onClick: codeMirror.collapseAll },
    { title: "Expand all", onClick: codeMirror.expandAll },
  ];

  onMounted(() => {
    window.oncontextmenu = (event: MouseEvent) => {
      let element = document.elementFromPoint(event.x, event.y);
      const isOverGutter = (() => {
        while (!!element) {
          if (element.classList.contains("cm-gutters")) {
            return true;
          }
          element = element.parentElement;
        }
        return false;
      })();

      if (isOverGutter) {
        event.preventDefault();
        position.value = { x: event.x, y: event.y };
        options.value = gutterContextMenuOptions;
      }
    };
  });

  onUnmounted(() => (window.oncontextmenu = null));

  return {
    position,
    showing,
    options,
    dismiss,
  };
});
