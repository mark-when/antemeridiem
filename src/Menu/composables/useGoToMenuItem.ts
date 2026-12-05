import { PanelEditor } from "@/Panels/panelStore";
import { computed } from "vue";
import { usePageStore } from "@/Pages/pageStore";

export const useGoToMenuItem = () => {
  const pageStore = usePageStore();
  // const menuStore = useMenuStore();

  // const goTo = (menuItem: MenuItemName | "editor") => {
  //   // pageStore.activePageState?.panels.setVisibility("editor", true);
  //   menuItem !== "editor" && menuStore.setExpanded(menuItem);
  // };

  // const goToOrToggle = (item: MenuItemName) => {};

  const editorVisible = computed(
    // @ts-ignore
    () => pageStore.activePageState?.panels.editorPanelState.visible
  );
  const toggleEditor = () => {
    pageStore.activePageState?.panels.setVisibility(
      PanelEditor,
      !editorVisible.value
    );
  };

  return { toggleEditor };
};
