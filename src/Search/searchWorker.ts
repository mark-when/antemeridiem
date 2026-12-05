/// <reference lib="webworker" />

import { extractSnippet, tokenizeQuery } from "./searchUtils";

type SearchWorkerFile = {
  key: string;
  handle: FileSystemFileHandle;
};

type SearchRequest = {
  type: "search";
  id: number;
  query: string;
  files: SearchWorkerFile[];
  maxFileBytes?: number;
};

type CancelRequest = {
  type: "cancel";
  id: number;
};

type WorkerRequest = SearchRequest | CancelRequest;

type ProgressMessage = {
  type: "progress";
  id: number;
  results: Array<{
    key: string;
    snippet: string;
    matchCount: number;
  }>;
  processed: number;
  total: number;
};

type DoneMessage = {
  type: "done";
  id: number;
  results: ProgressMessage["results"];
  processed: number;
  total: number;
};

let activeSearchId = 0;
let cancelled = false;

const postProgress = (message: ProgressMessage | DoneMessage) => {
  (self as any).postMessage(message);
};

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;
  if (!data) return;

  if (data.type === "cancel") {
    if (data.id === activeSearchId) {
      cancelled = true;
    }
    return;
  }

  if (data.type !== "search") return;

  activeSearchId = data.id;
  cancelled = false;

  const query = data.query;
  const terms = tokenizeQuery(query);
  const total = data.files.length;
  const maxFileBytes = data.maxFileBytes ?? 2_000_000; // 2MB default cap

  const allResults: ProgressMessage["results"] = [];
  let batch: ProgressMessage["results"] = [];

  const flush = (processed: number, done: boolean) => {
    if (!batch.length && !done) return;
    const msg: ProgressMessage | DoneMessage = done
      ? {
          type: "done",
          id: data.id,
          results: allResults,
          processed,
          total,
        }
      : {
          type: "progress",
          id: data.id,
          results: batch,
          processed,
          total,
        };
    postProgress(msg);
    batch = [];
  };

  for (let i = 0; i < data.files.length; i++) {
    if (cancelled || data.id !== activeSearchId) {
      return;
    }

    const { key, handle } = data.files[i];

    try {
      const file = await handle.getFile();
      if (file.size > maxFileBytes) {
        continue;
      }
      const content = await file.text();
      if (!terms.length) {
        continue;
      }

      const { snippet, matchCount } = extractSnippet(content, query);
      if (!matchCount) {
        continue;
      }

      const entry = {
        key,
        snippet,
        matchCount,
      };
      allResults.push(entry);
      batch.push(entry);

      if (batch.length >= 10) {
        flush(i + 1, false);
      }
    } catch {
      // Ignore unreadable files.
    }

    if ((i + 1) % 20 === 0) {
      await new Promise((r) => setTimeout(r, 0));
      flush(i + 1, false);
    }
  }

  flush(total, true);
};
