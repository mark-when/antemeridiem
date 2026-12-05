import type { useMarkwhen } from "@/Markwhen/useMarkwhen";
import type { useImports } from "./useImports";
import { computed } from "vue";
import { iter, type Timeline } from "@markwhen/parser";

export const tagsFromHeader = (header: any) =>
  Object.keys(header)
    .filter((entry) => entry.startsWith(")"))
    .reduce(
      (prev, curr) => ({
        ...prev,
        [curr.replace(")", "")]: header[curr],
      }),
      {} as { [key: string]: any }
    );

export const tagsFromMw = (mw: Timeline) => {
  const tags = tagsFromHeader(mw.header);
  for (const { eventy } of iter(mw.events)) {
    for (const t of eventy.tags) {
      if (!tags[t]) {
        tags[t] = undefined;
      }
    }
  }
  return tags;
};

export const useTags = (
  mw: ReturnType<typeof useMarkwhen>,
  imports: ReturnType<typeof useImports>
) => {
  const tags = computed(() => {
    const allTags: { [path: string]: { [tag: string]: any } } = {
      default: tagsFromMw(mw.markwhen.value),
    };
    imports.enabledAndLoadedImports.value.forEach(([path, value]) => {
      allTags[path] = tagsFromHeader(value.header);
    });
    return allTags;
  });
  return tags;
};
