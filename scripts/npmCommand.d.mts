import type {
  ChildProcess,
  SpawnOptions,
  SpawnSyncOptions,
  SpawnSyncReturns,
} from "node:child_process";

export declare const spawnNpm: (
  args: readonly string[],
  options?: SpawnOptions,
) => ChildProcess;

export declare const spawnNpmSync: (
  args: readonly string[],
  options?: SpawnSyncOptions,
) => SpawnSyncReturns<string | Buffer>;
