import { computed, reactive, ref, watch, watchEffect, type Ref } from "vue";
import type { ParseResult, Timeline } from "@markwhen/parser";
import { transformRoot } from "./composables/useTransform";
import type { useImports } from "@/Pages/composables/useImports";
export const sorts = ["none", "down", "up"] as Sort[];
export type Sort = "none" | "down" | "up";

export type Filters = { [path: string]: string[] };

export const useTransform = (
  markwhen: Ref<Timeline>,
  tags: Ref<{ [path: string]: { [key: string]: any } }>,
  imports: ReturnType<typeof useImports>
) => {
  const sort = ref("none" as Sort);
  const filter = reactive({} as Filters);
  const filterUntagged = ref(false);
  const filterDialogShowing = ref(false);

  watchEffect(() => {
    for (const path of Object.keys(tags.value)) {
      if (!filter[path]) {
        filter[path] = [];
      }
    }
  });

  const setSort = (s: Sort) => (sort.value = s);
  const clear = () => {
    filterUntagged.value = false;
    for (const key of Object.keys(filter)) {
      delete filter[key];
    }
  };
  const toggleSort = () =>
    (sort.value = sorts[(sorts.indexOf(sort.value) + 1) % sorts.length]);

  const addFilterTag = (path: string, tag: string) => {
    if (!Object.keys(tags.value[path]).includes(tag)) {
      return;
    }
    const index = filter[path].indexOf(tag);
    if (index >= 0) {
      return;
    }
    filter[path].push(tag);
  };

  const filterTag = (path: string, tag: string) => {
    const index = filter[path].indexOf(tag);
    if (index >= 0) {
      filter[path].splice(index, 1);
    } else {
      filter[path].push(tag);
    }
  };
  const toggleFilterUntagged = () =>
    (filterUntagged.value = !filterUntagged.value);

  const setFilterDialogShowing = (showing: boolean) => {
    filterDialogShowing.value = showing;
  };

  const transformedEvents = computed(() =>
    transformRoot(
      markwhen.value?.events,
      imports.enabledAndLoadedImports.value,
      filter,
      filterUntagged.value,
      sort.value
    )
  );

  return {
    // state
    sort,
    filter,
    filterUntagged,
    filterDialogShowing,

    // actions
    setSort,
    clear,
    toggleSort,
    filterTag,
    toggleFilterUntagged,
    setFilterDialogShowing,
    addFilterTag,

    // getters
    transformedEvents,
  };
};
