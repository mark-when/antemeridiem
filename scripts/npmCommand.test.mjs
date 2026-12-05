import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, mkdir, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { spawnNpm, spawnNpmSync } from "./npmCommand.mjs";

const fixture = async (t) => {
  const root = await realpath(
    await mkdtemp(path.join(os.tmpdir(), "npm launcher ")),
  );
  t.after(() => rm(root, { recursive: true, force: true }));
  const cli = path.join(root, "npm cli.mjs");
  const cwd = path.join(root, "working directory");
  await mkdir(cwd);
  await writeFile(
    cli,
    `import { writeFileSync } from "node:fs";
if (process.env.MERIDIEM_LOCAL_PACKAGE_RECEIPT) {
  writeFileSync(process.env.MERIDIEM_LOCAL_PACKAGE_RECEIPT, JSON.stringify({ outputPaths: ["fixture package"] }));
}
console.log(JSON.stringify({
  args: process.argv.slice(2), cwd: process.cwd(), marker: process.env.NPM_TEST_MARKER,
  product: process.env.MERIDIEM_DESKTOP_PRODUCT, port: process.env.WEB_DEV_PORT,
  electronRunAsNode: process.env.ELECTRON_RUN_AS_NODE,
}));
process.exitCode = Number(process.env.NPM_TEST_EXIT_CODE || 0);
`,
  );
  const previous = process.env.npm_execpath;
  process.env.npm_execpath = cli;
  t.after(() => {
    if (previous === undefined) delete process.env.npm_execpath;
    else process.env.npm_execpath = previous;
  });
  const env = { ...process.env, PATH: "", NPM_TEST_MARKER: "inherited" };
  for (const key of [
    "ELECTRON_RUN_AS_NODE",
    "MERIDIEM_DESKTOP_PRODUCT",
    "MERIDIEM_LOCAL_PACKAGE_RECEIPT",
    "WEB_DEV_PORT",
    "NPM_TEST_EXIT_CODE",
  ])
    delete env[key];
  return { cwd, env };
};

const args = [
  "run",
  "fixture",
  "--",
  "two words",
  'a"b',
  "& echo unexpected",
  "$(echo unexpected)",
];

test("asynchronous npm launch preserves literal arguments, cwd, environment and failure status without PATH", async (t) => {
  const { cwd, env } = await fixture(t);
  const child = spawnNpm(args, {
    cwd,
    env: { ...env, NPM_TEST_EXIT_CODE: "23" },
  });
  let stdout = "";
  child.stdout.on("data", (data) => {
    stdout += data;
  });
  const [code, signal] = await once(child, "close");
  assert.equal(code, 23);
  assert.equal(signal, null);
  assert.deepEqual(JSON.parse(stdout), { args, cwd, marker: "inherited" });
});

test("synchronous npm launch preserves literal arguments and failure status without PATH", async (t) => {
  const { cwd, env } = await fixture(t);
  const result = spawnNpmSync(args, {
    cwd,
    env: { ...env, NPM_TEST_EXIT_CODE: "17" },
    encoding: "utf8",
  });
  assert.ifError(result.error);
  assert.equal(result.status, 17);
  assert.deepEqual(JSON.parse(result.stdout), {
    args,
    cwd,
    marker: "inherited",
  });
});

test("desktop dev wrapper forwards the local product and clears Electron's Node mode", async (t) => {
  const { cwd, env } = await fixture(t);
  const result = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL("./startElectronDev.mjs", import.meta.url)),
      "--local",
    ],
    {
      cwd,
      env: {
        ...env,
        ELECTRON_RUN_AS_NODE: "1",
        WEB_DEV_PORT: "5199",
        NPM_TEST_EXIT_CODE: "19",
      },
      encoding: "utf8",
    },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 19);
  assert.deepEqual(JSON.parse(result.stdout), {
    args: ["run", "start:electron"],
    cwd,
    marker: "inherited",
    product: "local",
    port: "5199",
  });
});

test("local Forge wrapper forwards arguments and accepts the package receipt", async (t) => {
  const { cwd, env } = await fixture(t);
  const result = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL("./runLocalForge.mjs", import.meta.url)),
      "package",
      "--out=directory with spaces",
    ],
    {
      cwd,
      env,
      encoding: "utf8",
    },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const [capture, message] = result.stdout.trim().split("\n");
  assert.deepEqual(JSON.parse(capture), {
    args: [
      "exec",
      "--",
      "electron-forge",
      "package",
      "--out=directory with spaces",
    ],
    cwd,
    marker: "inherited",
    product: "local",
  });
  assert.equal(message, "Packaged local app: fixture package");
});
