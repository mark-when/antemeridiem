import {
  Event,
  EventGroup,
  isEvent,
  toDateRange,
  type Eventy,
  type ParseResult,
  type Path,
} from "@markwhen/parser";

export type Sort = "none" | "down" | "up";
export type CliSort = "none" | "asc" | "desc";
export type Filters = { [path: string]: string[] };
export type Source = string;
export const defaultSourceName = "default";

export type Sourced<T extends Eventy> = T extends Event
  ? T & { source?: Source; originalPath?: Path }
  : T & {
      source?: Source;
      originalPath?: Path;
      children: Array<Sourced<Eventy>>;
    };

export const cliSortToTransformSort = (sort?: CliSort): Sort =>
  sort === "asc" ? "down" : sort === "desc" ? "up" : "none";

const assignSource = (node: Sourced<Eventy>, source: Source, path: Path) => {
  node.source = source;
  node.originalPath = [...path];
  if (!isEvent(node)) {
    node.children.forEach((n, i) => assignSource(n, source, [...path, i]));
  }
  return node;
};

const cloneGroupShell = (node: Sourced<EventGroup>): Sourced<EventGroup> => {
  const cloned = new EventGroup() as Sourced<EventGroup>;
  Object.assign(cloned, node, { children: [] });
  return cloned;
};

const earliestFromDateTimeMs = (node: Eventy): number | undefined => {
  if (!node) {
    return undefined;
  }
  if (isEvent(node)) {
    return +toDateRange(node.dateRangeIso).fromDateTime;
  }
  let earliest: number | undefined;
  for (const child of node.children) {
    const childMs = earliestFromDateTimeMs(child);
    if (
      childMs !== undefined &&
      (earliest === undefined || childMs < earliest)
    ) {
      earliest = childMs;
    }
  }
  return earliest;
};

/**
 * Filters, merges imports, assigns source metadata, and sorts a root EventGroup.
 *
 * `filterUntagged` semantics (matching in-app filter controls):
 * - When `filterUntagged` is `false` and `filter[source]` is empty: keeps all events.
 * - When `filterUntagged` is `false` and `filter[source]` has tags: keeps only events matching those tags.
 * - When `filterUntagged` is `true` and `filter[source]` is empty: keeps only untagged events/groups.
 * - When `filterUntagged` is `true` and `filter[source]` has tags: keeps untagged events AND events matching those tags.
 */
export const transformRoot = (
  eventy: Sourced<EventGroup>,
  imports: [string, ParseResult][],
  filter: Filters,
  filterUntagged: boolean,
  sort: Sort
): Sourced<EventGroup> | undefined => {
  const sourcedTimelines: [Source, Eventy][] = [];
  if (eventy?.children) {
    for (const n of eventy.children) {
      sourcedTimelines.push([defaultSourceName, n]);
    }
  }
  for (const [source, timeline] of imports) {
    const nodes = timeline.events.children;
    for (const n of nodes) {
      sourcedTimelines.push([source, n]);
    }
  }
  const rootArray = new EventGroup() as Sourced<EventGroup>;
  rootArray.children = sourcedTimelines.flatMap(([source, timeline], i) => {
    const transformed = transform(
      timeline as Sourced<Eventy>,
      source,
      filter,
      filterUntagged,
      [i]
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
    if (!tags || tags.length === 0) {
      return assignSource(node, source, path);
    }
    if (filter[source] && filter[source].length) {
      if (tags.some((tag: string) => filter[source].includes(tag))) {
        return assignSource(node, source, path);
      }
      return filterNodeArray(node, source, filter, filterUntagged, path);
    }
    return undefined;
  }
  if (!filter[source] || !filter[source].length) {
    return assignSource(node, source, path);
  }
  if (tags?.some((tag: string) => filter[source].includes(tag))) {
    return assignSource(node, source, path);
  }
  return filterNodeArray(node, source, filter, filterUntagged, path);
};

const filterNodeArray = (
  node: Sourced<EventGroup>,
  source: Source,
  filter: Filters,
  filterUntagged: boolean,
  path: Path
): Sourced<EventGroup> | undefined => {
  const cloned = cloneGroupShell(node);
  cloned.children = node.children.flatMap((n: Eventy, i) => {
    const transformed = transform(
      n as Sourced<Eventy>,
      source,
      filter,
      filterUntagged,
      [...path, i]
    );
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
  const cloned = cloneGroupShell(node);
  if (node.source) {
    cloned.source = node.source;
  }
  cloned.children = node.children
    .flatMap((n: Sourced<Eventy>): Sourced<Eventy>[] => {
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
      const leftDateTime = earliestFromDateTimeMs(left) ?? 0;
      const rightDateTime = earliestFromDateTimeMs(right) ?? 0;
      return sort === "down"
        ? leftDateTime - rightDateTime
        : rightDateTime - leftDateTime;
    });
  return cloned;
};
