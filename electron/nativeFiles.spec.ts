import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import {
  AuthorizedNativeFileRegistry,
  extractOpenFilePaths,
} from "./nativeFiles";

const tempDirs: string[] = [];

const makeTempDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "antemeridiem-native-files-"));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("extractOpenFilePaths", () => {
  test("extracts existing file paths and ignores flags, deep links, directories, and missing files", () => {
    const dir = makeTempDir();
    const mwFile = path.join(dir, "plan.mw");
    const mdFile = path.join(dir, "notes.md");
    const subDir = path.join(dir, "folder");
    fs.writeFileSync(mwFile, "2026-01-01: Start\n", "utf8");
    fs.writeFileSync(mdFile, "# Notes\n", "utf8");
    fs.mkdirSync(subDir);

    const extracted = extractOpenFilePaths(
      [
        "/Applications/Ante Meridiem.app/Contents/MacOS/Ante Meridiem",
        "--squirrel-firstrun",
        "-psn_0_12345",
        "meridiem-local://auth?t=123",
        "https://example.com",
        subDir,
        path.join(dir, "missing.mw"),
        "plan.mw",
        mwFile, // duplicate after resolution
        mdFile,
      ],
      {
        deepLinkScheme: "meridiem-local",
        isPackaged: true,
        cwd: dir,
      },
    );

    expect(extracted).toEqual([mwFile, mdFile]);
  });

  test("skips argv[1] entry script in unpackaged dev mode", () => {
    const dir = makeTempDir();
    const devEntry = path.join(dir, "main.js");
    const docFile = path.join(dir, "timeline.mw");
    fs.writeFileSync(devEntry, "console.log('dev');", "utf8");
    fs.writeFileSync(docFile, "2026: Hello", "utf8");

    const extracted = extractOpenFilePaths(
      ["/path/to/electron", devEntry, "--inspect", docFile],
      { isPackaged: false, cwd: dir },
    );

    expect(extracted).toEqual([docFile]);
  });

  test("supports filenames starting with dash after --", () => {
    const dir = makeTempDir();
    const dashed = path.join(dir, "-schedule.mw");
    fs.writeFileSync(dashed, "2026: Dashed", "utf8");

    const extracted = extractOpenFilePaths(
      ["/app", "--", "-schedule.mw"],
      { isPackaged: true, cwd: dir },
    );

    expect(extracted).toEqual([dashed]);
  });
});

describe("AuthorizedNativeFileRegistry", () => {
  test("restricts read and write strictly to authorized paths", async () => {
    const dir = makeTempDir();
    const allowed = path.join(dir, "allowed.mw");
    const secret = path.join(dir, "secret.mw");
    fs.writeFileSync(allowed, "initial content", "utf8");
    fs.writeFileSync(secret, "do not read", "utf8");

    const registry = new AuthorizedNativeFileRegistry();
    const descriptors = registry.authorizeMany([allowed, path.join(dir, "nope.mw")]);
    expect(descriptors).toEqual([{ path: allowed, name: "allowed.mw" }]);

    expect(await registry.read(allowed)).toBe("initial content");
    await registry.write(allowed, "updated content");
    expect(fs.readFileSync(allowed, "utf8")).toBe("updated content");

    await expect(registry.read(secret)).rejects.toThrow("Unauthorized native file path");
    await expect(registry.write(secret, "hacked")).rejects.toThrow("Unauthorized native file path");
  });

  test("queues and drains pending descriptors once", () => {
    const dir = makeTempDir();
    const file = path.join(dir, "doc.mw");
    fs.writeFileSync(file, "hello", "utf8");

    const registry = new AuthorizedNativeFileRegistry();
    const descriptors = registry.authorizeMany([file]);
    registry.enqueue(descriptors);

    expect(registry.drainPending()).toEqual([{ path: file, name: "doc.mw" }]);
    expect(registry.drainPending()).toEqual([]);
  });

  test("preserves symlinks when writing", async () => {
    const dir = makeTempDir();
    const realFile = path.join(dir, "real.mw");
    const linkFile = path.join(dir, "link.mw");
    fs.writeFileSync(realFile, "before", "utf8");
    fs.symlinkSync(realFile, linkFile);

    const registry = new AuthorizedNativeFileRegistry();
    registry.authorize(linkFile);
    await registry.write(linkFile, "after");

    expect(fs.lstatSync(linkFile).isSymbolicLink()).toBe(true);
    expect(fs.readFileSync(realFile, "utf8")).toBe("after");
  });
});
