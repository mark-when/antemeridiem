import type { ParseResult, Timeline } from "@markwhen/parser";
import ParseWorker from "@/Markwhen/parse.worker.ts?worker";
import IncrementalWorker from "@/Markwhen/incrementalParse.worker.ts?worker";
import type { ChangeSet, Text } from "@codemirror/state";
import { useSettingsStore } from "@/Settings/settingsStore";

type Worker = {
  worker: globalThis.Worker;
  running: boolean;
  symbol: Symbol;
};

export type Update = {
  text: Text;
  changes: ChangeSet;
  previousParse?: ParseResult;
};

class WorkerPool {
  workers = [] as Worker[];
  incremental: boolean;
  constructor(incremental: boolean) {
    this.incremental = incremental;
  }

  getWorker() {
    for (let i = 0; i < this.workers.length; i++) {
      if (!this.workers[i].running) {
        this.workers[i].running = true;
        return this.workers[i];
      }
    }
    let newWorker = WorkerPool.newWorker(this.incremental);
    newWorker.running = true;
    this.workers.push(newWorker);
    return newWorker;
  }

  static newWorker(incremental: boolean): Worker {
    return {
      worker: incremental ? new IncrementalWorker() : new ParseWorker(),
      running: false,
      symbol: Symbol(),
    };
  }

  async execute(u: Update): Promise<Timeline> {
    return new Promise((resolve, reject) => {
      const worker = this.getWorker();
      worker.worker.onmessage = (message) => {
        worker.running = false;
        const result = message.data as ParseResult & { error?: Error };
        if (!result.error) {
          resolve(result);
        } else {
          reject(result.error);
          console.log(result.error);
        }
      };
      const text = u.text.toJSON();
      const changes = u.changes.toJSON();
      worker.worker.postMessage({
        text,
        changes,
        previousParse: u.previousParse,
      });
    });
  }
}

const incPool = new WorkerPool(true);
const pool = new WorkerPool(false);
export const parseWithWorker = async (update: Update) => {
  const res = await (useSettingsStore().incrementalParsing
    ? incPool.execute(update)
    : pool.execute(update));
  return res;
};
