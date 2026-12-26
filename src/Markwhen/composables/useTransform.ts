import { toRaw } from "vue";
import type { EventGroup, Eventy, ParseResult, Path } from "@markwhen/parser";
import {
  cliSortToTransformSort,
  defaultSourceName,
  transform as coreTransform,
  transformRoot as coreTransformRoot,
  type CliSort,
  type Filters,
  type Sort,
  type Source,
  type Sourced,
} from "@/core/transform";

export {
  cliSortToTransformSort,
  defaultSourceName,
  type CliSort,
  type Filters,
  type Sort,
  type Source,
  type Sourced,
};

export const transformRoot = (
  eventy: Sourced<EventGroup>,
  imports: [string, ParseResult][],
  filter: Filters,
  filterUntagged: boolean,
  sort: Sort
): Sourced<EventGroup> | undefined => {
  const rawEventy = toRaw(eventy);
  const rawImports = imports.map(
    ([source, timeline]) => [source, toRaw(timeline)] as [string, ParseResult]
  );
  const result = coreTransformRoot(
    rawEventy,
    rawImports,
    filter,
    filterUntagged,
    sort
  );
  return result ? toRaw(result) : undefined;
};

export const transform = (
  node: Sourced<Eventy>,
  source: Source,
  filter: Filters,
  filterUntagged: boolean,
  path: Path
): Sourced<Eventy> | undefined => {
  const result = coreTransform(
    toRaw(node),
    source,
    filter,
    filterUntagged,
    path
  );
  return result ? toRaw(result) : undefined;
};
