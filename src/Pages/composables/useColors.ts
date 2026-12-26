import type { useMarkwhen } from "@/Markwhen/useMarkwhen";
import type { useImports } from "./useImports";
import type { Timeline } from "@markwhen/parser";
import { computed } from "vue";
import {
  buildColorMap,
  colorMapAndRangesFromMarkwhen,
  type ColorMap,
} from "@/core/colorMap";

export { buildColorMap, colorMapAndRangesFromMarkwhen, type ColorMap };

type Mw = ReturnType<typeof useMarkwhen>;
type Imports = ReturnType<typeof useImports>;

export const useColors = (markwhen: Mw, imports: Imports) => {
  const map = computed(() =>
    buildColorMap(
      markwhen.markwhen.value,
      imports.enabledAndLoadedImports.value.map(
        ([p, t]) => [p, t] as [string, Timeline]
      )
    )
  );
  return map;
};
