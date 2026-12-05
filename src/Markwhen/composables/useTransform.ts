import { ranges } from "@/utilities/ranges";
import {
  Event,
  EventGroup,
  isEvent,
  type Eventy,
  type ParseResult,
  type Path,
} from "@markwhen/parser";
import { toDateRange } from "@markwhen/parser";
import { toRaw } from "vue";
import type { Filters, Sort } from "../useTransform";

export type Source = string;
export const defaultSourceName = "default";
export type Sourced<T extends Eventy> = T extends Event
  ? T & { source?: Source; originalPath?: Path }
  : T & {
      source?: Source;
      originalPath?: Path;
      children: Array<Sourced<Eventy>>;
    };

const assignSource = (node: Sourced<Eventy>, source: Source, path: Path) => {
  node.source = source;
  node.originalPath = path;
  if (!isEvent(node)) {
    node.children.forEach((n, i) => assignSource(n, source, [...path, i]));
  }
  return node;
};

// This is particularly for the 'untagged' filter case, because the root node
// isn't going to have any tags
export const transformRoot = (
  eventy: Sourced<EventGroup>,
  imports: [string, ParseResult][],
  filter: Filters,
  filterUntagged: boolean,
  sort: Sort
) => {
  const sourcedTimelines: [Source, Eventy][] = [];
  for (const n of eventy.children) {
    sourcedTimelines.push([defaultSourceName, n]);
  }
  for (const [source, timeline] of imports) {
    const nodes = timeline.events.children;
    for (const n of nodes) {
      sourcedTimelines.push([source, n]);
    }
  }
  const rootArray = new EventGroup();
  rootArray.children = sourcedTimelines.flatMap(([source, timeline], i) => {
    const transformed = toRaw(
      transform(timeline, source, filter, filterUntagged, [i])
    );
    return transformed ? [transformed] : [];
  });

  if (!rootArray.children.length) {
    return undefined;
  }
  return sortNodeArray(rootArray, sort);
};

export const transform = (
  node: Sourced<Eventy>,
  source: Source,
  filter: Filters,
  filterUntagged: boolean,
  path: Path
): Sourced<Eventy> | undefined => {
  if (!node) {
    return undefined;
  }
  node.source = source;
  node.originalPath = [...path];
  if (isEvent(node)) {
    const tags = node.tags;
    if (filterUntagged) {
      if (tags.length === 0) {
        return node;
      }
      if (filter[source] && filter[source].length) {
        return tags.some((tag: string) => filter[source].includes(tag))
          ? node
          : undefined;
      }
      return undefined;
    }
    if (!filter[source] || !filter[source].length) {
      return node;
    }
    return tags.some((tag: string) => filter[source].includes(tag))
      ? node
      : undefined;
  }

  const tags = node.tags;
  if (filterUntagged) {
    if (!tags || tags?.length === 0) {
      return assignSource(node, source, path);
    }
    if (filter[source] && filter[source].length) {
      if (tags?.some((tag: string) => filter[source].includes(tag))) {
        return assignSource(node, source, path);
      }
      const filtered = filterNodeArray(
        node,
        source,
        filter,
        filterUntagged,
        path
      );
      return filtered;
    }
    return undefined;
  }
  if (!filter[source] || !filter[source].length) {
    return assignSource(node, source, path);
  }
  if (tags?.some((tag: string) => filter[source].includes(tag))) {
    return assignSource(node, source, path);
  }
  const filtered = filterNodeArray(node, source, filter, filterUntagged, path);
  return filtered;
};

const filterNodeArray = (
  node: Sourced<EventGroup>,
  source: Source,
  filter: Filters,
  filterUntagged: boolean,
  path: Path
): Sourced<EventGroup> | undefined => {
  const cloned: Sourced<EventGroup> = structuredClone(node);
  cloned.children = node.children.flatMap((n: Eventy, i) => {
    const transformed = transform(n, source, filter, filterUntagged, [
      ...path,
      i,
    ]);
    return transformed ? [transformed] : [];
  });
  if (!cloned.children.length) {
    return undefined;
  }
  return cloned;
};

const sortNodeArray = (
  node: Sourced<EventGroup> | undefined,
  sort: Sort
): Sourced<EventGroup> | undefined => {
  if (!node) {
    return undefined;
  }
  if (sort === "none") {
    return node;
  }
  const cloned: Sourced<EventGroup> = structuredClone(node);
  if (node.source) {
    cloned.source = node.source;
  }
  cloned.children = node.children
    .flatMap((n: Eventy): Eventy[] => {
      if (!n) {
        return [];
      }
      if (isEvent(n)) {
        return [n];
      }
      const sorted = sortNodeArray(n, sort);
      if (sorted) {
        return [sorted];
      }
      return [];
    })
    .sort((left, right) => {
      const fromDateTime = (n: Eventy) =>
        isEvent(n)
          ? toDateRange(n.dateRangeIso).fromDateTime
          : ranges(n, 100)?.fromDateTime;

      const leftDateTime = fromDateTime(left);
      const rightDateTime = fromDateTime(right);
      return sort === "down"
        ? +(leftDateTime || 0) - +(rightDateTime || 0)
        : +(rightDateTime || 0) - +(leftDateTime || 0);
    });
  return cloned;
};
