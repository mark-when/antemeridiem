import { randomBytes } from "node:crypto";
import { statSync } from "node:fs";
import { lstat, readFile, realpath, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NativeOpenFileDescriptor } from "../src/types/desktopElectron";

const URL_SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//;

export type ExtractOpenFilePathsOptions = {
  deepLinkScheme?: string;
  isPackaged?: boolean;
  cwd?: string;
  statSync?: (target: string) => { isFile(): boolean };
};

/**
 * Extracts existing regular file paths from Electron `process.argv` or
 * `second-instance` argv, filtering out Electron flags, Squirrel flags,
 * URL/deep-link arguments, and the unpackaged dev entry argument.
 */
export const extractOpenFilePaths = (
  argv: readonly string[],
  options: ExtractOpenFilePathsOptions = {},
): string[] => {
  const {
    deepLinkScheme,
    isPackaged = true,
    cwd = process.cwd(),
    statSync: stat = statSync,
  } = options;

  // Packaged apps receive [execPath, ...args]; unpackaged Electron receives
  // [execPath, appEntryOrDir, ...args].
  const startIndex = isPackaged ? 1 : 2;
  const results: string[] = [];
  const seen = new Set<string>();
  let endOfOptions = false;

  for (let i = startIndex; i < argv.length; i += 1) {
    const raw = argv[i];
    if (!raw || typeof raw !== "string") {
      continue;
    }

    if (!endOfOptions && raw === "--") {
      endOfOptions = true;
      continue;
    }

    if (!endOfOptions && raw.startsWith("-")) {
      continue;
    }

    if (
      (deepLinkScheme && raw.startsWith(`${deepLinkScheme}://`)) ||
      URL_SCHEME_PATTERN.test(raw)
    ) {
      continue;
    }

    const resolved = path.resolve(cwd, raw);
    if (seen.has(resolved)) {
      continue;
    }

    try {
      if (stat(resolved).isFile()) {
        seen.add(resolved);
        results.push(resolved);
      }
    } catch {
      // Ignore non-existent paths, directories, or inaccessible entries.
    }
  }

  return results;
};

/**
 * Main-process allowlist for files explicitly opened via argv,
 * `second-instance`, or macOS `open-file`. Renderer IPC can only read or write
 * files that exist in this registry.
 */
export class AuthorizedNativeFileRegistry {
  private readonly authorized = new Map<string, NativeOpenFileDescriptor>();
  private readonly pending = new Map<string, NativeOpenFileDescriptor>();

  constructor(
    private readonly stat: (target: string) => { isFile(): boolean } = statSync,
  ) {}

  authorize(filePath: string): NativeOpenFileDescriptor | null {
    if (!filePath || typeof filePath !== "string") {
      return null;
    }
    const resolved = path.resolve(filePath);
    try {
      if (!this.stat(resolved).isFile()) {
        return null;
      }
    } catch {
      return null;
    }

    const existing = this.authorized.get(resolved);
    if (existing) {
      return existing;
    }

    const descriptor: NativeOpenFileDescriptor = {
      path: resolved,
      name: path.basename(resolved),
    };
    this.authorized.set(resolved, descriptor);
    return descriptor;
  }

  authorizeMany(filePaths: readonly string[]): NativeOpenFileDescriptor[] {
    const descriptors: NativeOpenFileDescriptor[] = [];
    const seen = new Set<string>();
    for (const filePath of filePaths) {
      const descriptor = this.authorize(filePath);
      if (descriptor && !seen.has(descriptor.path)) {
        seen.add(descriptor.path);
        descriptors.push(descriptor);
      }
    }
    return descriptors;
  }

  enqueue(descriptors: readonly NativeOpenFileDescriptor[]) {
    for (const descriptor of descriptors) {
      if (this.authorized.has(descriptor.path)) {
        this.pending.set(descriptor.path, descriptor);
      }
    }
  }

  drainPending(): NativeOpenFileDescriptor[] {
    const drained = Array.from(this.pending.values());
    this.pending.clear();
    return drained;
  }

  isAuthorized(filePath: string): boolean {
    if (!filePath || typeof filePath !== "string") {
      return false;
    }
    return this.authorized.has(path.resolve(filePath));
  }

  private assertAuthorized(filePath: string): string {
    if (!filePath || typeof filePath !== "string") {
      throw new Error("Unauthorized native file path");
    }
    const resolved = path.resolve(filePath);
    if (!this.authorized.has(resolved)) {
      throw new Error(`Unauthorized native file path: ${resolved}`);
    }
    return resolved;
  }

  async read(filePath: string): Promise<string> {
    const resolved = this.assertAuthorized(filePath);
    return readFile(resolved, "utf8");
  }

  async write(filePath: string, content: string): Promise<void> {
    const resolved = this.assertAuthorized(filePath);
    if (typeof content !== "string") {
      throw new Error("Native file content must be a string");
    }

    // Preserve symlinks by targeting the resolved real file when possible.
    let targetPath = resolved;
    try {
      const linkStat = await lstat(resolved);
      if (linkStat.isSymbolicLink()) {
        targetPath = await realpath(resolved);
      }
    } catch {
      targetPath = resolved;
    }

    const dir = path.dirname(targetPath);
    const tempPath = path.join(
      dir,
      `.${path.basename(targetPath)}.tmp-${process.pid}-${randomBytes(6).toString("hex")}`,
    );

    try {
      await writeFile(tempPath, content, "utf8");
      await rename(tempPath, targetPath);
    } catch (error) {
      await unlink(tempPath).catch(() => {});
      const code = (error as NodeJS.ErrnoException | undefined)?.code;
      if (code === "EPERM" || code === "EACCES" || code === "EXDEV") {
        // Fallback when atomic rename is blocked (e.g. Windows file locks or
        // restricted directory permissions where the file itself is writable).
        await writeFile(targetPath, content, "utf8");
        return;
      }
      throw error;
    }
  }
}
