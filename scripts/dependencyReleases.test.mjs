import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { resolveViewBundles } from "./viewBundles.mjs";
import { readReleases, useCandidateLock } from "./dependencyReleases.mjs";

const scriptRoot = fileURLToPath(new URL(".", import.meta.url));
const fixture = async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "dependency-release-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "products/local"), { recursive: true });
  const directory = path.join(root, "candidates");
  await mkdir(directory);
  const packages = [];
  const lock = { packages: {} };
  const dependencies = {};
  for (const name of ["editor", "timeline", "calendar", "resume"]) {
    const fullName = `@markwhen/${name}`;
    const contents = `rebuilt ${name} with updated README`;
    const integrity = `sha512-${createHash("sha512").update(contents).digest("base64")}`;
    const filename = `${name}.tgz`;
    await writeFile(path.join(directory, filename), contents);
    dependencies[fullName] = "1.0.0";
    packages.push({ name: fullName, version: "1.0.0", filename, integrity });
    lock.packages[`node_modules/${fullName}`] = {
      version: "1.0.0", resolved: `https://registry.npmjs.org/${name}.tgz`,
      integrity: name === "editor" ? "committed-editor-hash" : integrity,
    };
  }
  await writeFile(path.join(root, "package.json"), JSON.stringify({ type: "module", devDependencies: dependencies }));
  await writeFile(path.join(root, "products/local/package.json"), JSON.stringify({ dependencies: {} }));
  await writeFile(path.join(root, "package-lock.json"), JSON.stringify(lock));
  await writeFile(path.join(directory, "releases.json"), JSON.stringify({ packages }));
  return { root, directory, packages };
};

test("view bundling rejects v1 in isolation and rebuilds only incompatible views in the monorepo", async (t) => {
  const { root } = await fixture(t);
  const legacy = { id: "timeline", source: path.join(root, "old.html"), aliases: ["markwhen.timeline"] };
  const current = { id: "calendar", source: path.join(root, "current.html") };
  const v2 = "mw:view:ready __markwhen_initial_theme";
  await writeFile(legacy.source, "window.__markwhen_initial_state");
  await writeFile(current.source, v2);
  assert.deepEqual(await resolveViewBundles([current], root), [current]);
  await assert.rejects(resolveViewBundles([legacy], root), /timeline requires a View Protocol v2 bundle/);

  for (const id of ["view-client", "timeline"]) {
    const dir = path.join(root, id);
    await mkdir(path.join(dir, "node_modules"), { recursive: true });
    await writeFile(path.join(dir, "package.json"), JSON.stringify({
      name: `@markwhen/${id}`, scripts: { build: "node build.cjs" },
    }));
  }
  await writeFile(path.join(root, "view-client/build.cjs"),
    'require("node:fs").writeFileSync("client.js", "ready")');
  const build = path.join(root, "timeline/build.cjs");
  await writeFile(build, `
    const fs = require("node:fs");
    fs.accessSync("../view-client/client.js");
    fs.mkdirSync("dist", { recursive: true });
    fs.writeFileSync("dist/index.html", "${v2}");
  `);
  const views = await resolveViewBundles([legacy, current], root);
  assert.deepEqual(views, [
    { ...legacy, source: path.join(root, "timeline/dist/index.html") },
    current,
  ]);
  await writeFile(build, 'require("node:fs").writeFileSync("dist/index.html", "v1")');
  await assert.rejects(resolveViewBundles([legacy], root), /does not support View Protocol v2/);
});

test("local overrides accept rebuilt bytes while release verification rejects them", async (t) => {
  const { root, directory } = await fixture(t);
  const releases = await readReleases(directory, root);
  const original = await readFile(path.join(root, "package-lock.json"), "utf8");
  await assert.rejects(useCandidateLock(root, directory, releases), /Lockfile does not match/);
  assert.equal(await readFile(path.join(root, "package-lock.json"), "utf8"), original);
  await useCandidateLock(root, directory, releases, { allowChangedIntegrity: true });
  const lock = JSON.parse(await readFile(path.join(root, "package-lock.json"), "utf8"));
  assert.equal(lock.packages["node_modules/@markwhen/editor"].integrity, releases[0].integrity);
  assert.equal(lock.packages["node_modules/@markwhen/editor"].resolved, `file:${path.join(directory, "editor.tgz")}`);
});

test("local overrides still reject tampered tarballs and incompatible versions", async (t) => {
  const { root, directory, packages } = await fixture(t);
  packages[0].version = "2.0.0";
  await assert.rejects(useCandidateLock(root, directory, packages, { allowChangedIntegrity: true }), /Lockfile does not match/);
  await writeFile(path.join(directory, "editor.tgz"), "unverified changes");
  await assert.rejects(readReleases(directory, root), /Integrity mismatch/);
});

test("the local installer restores the release lockfile after npm succeeds or fails", async (t) => {
  const { root, directory, packages } = await fixture(t);
  const scripts = path.join(root, "scripts");
  await mkdir(scripts);
  for (const filename of ["useDependencyReleases.mjs", "dependencyReleases.mjs", "npmCommand.mjs"])
    await writeFile(path.join(scripts, filename), await readFile(path.join(scriptRoot, filename)));
  const npmStub = path.join(root, "npm-stub.cjs");
  await writeFile(npmStub, `
    const fs = require("node:fs");
    const lock = JSON.parse(fs.readFileSync("package-lock.json"));
    if (lock.packages["node_modules/@markwhen/editor"].integrity !== process.env.EXPECTED_INTEGRITY) process.exit(99);
    fs.writeFileSync("npm-invoked", "yes");
    process.exit(Number(process.env.NPM_TEST_EXIT));
  `);
  const filename = path.join(root, "package-lock.json");
  const original = await readFile(filename, "utf8");
  const strict = spawnSync(process.execPath, [path.join(scripts, "useDependencyReleases.mjs"), directory, "--strict"], {
    cwd: root, encoding: "utf8", env: { ...process.env, npm_execpath: npmStub },
  });
  assert.equal(strict.status, 1);
  assert.match(strict.stderr, /Lockfile does not match/);
  assert.ok(!existsSync(path.join(root, "npm-invoked")));
  assert.equal(await readFile(filename, "utf8"), original);
  for (const exitCode of [0, 42]) {
    const result = spawnSync(process.execPath, [path.join(scripts, "useDependencyReleases.mjs"), directory], {
      cwd: root, encoding: "utf8",
      env: { ...process.env, npm_execpath: npmStub, EXPECTED_INTEGRITY: packages[0].integrity, NPM_TEST_EXIT: String(exitCode) },
    });
    assert.equal(result.status, exitCode === 0 ? 0 : 1, result.stderr);
    assert.equal(await readFile(path.join(root, "npm-invoked"), "utf8"), "yes");
    assert.equal(await readFile(filename, "utf8"), original);
  }
});

test("postinstall patches the app only during its own install", async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "linked app "));
  t.after(() => rm(root, { recursive: true, force: true }));
  const app = path.join(root, "app");
  await mkdir(app);
  const hook = path.join(app, "postinstall.mjs");
  await writeFile(hook, await readFile(path.join(scriptRoot, "postinstall.mjs")));
  const install = (prefix) => spawnSync(process.execPath, [hook], {
    cwd: app, encoding: "utf8",
    env: { ...process.env, npm_config_local_prefix: prefix },
  });

  // The parent can install its file: dependency before the app has any tools.
  const linked = install(root);
  assert.equal(linked.status, 0, linked.stderr);
  assert.notEqual(install(app).status, 0, "missing patch tooling must fail a direct install");

  const patcher = path.join(app, "node_modules/patch-package");
  await mkdir(patcher, { recursive: true });
  await writeFile(path.join(patcher, "index.js"), 'console.log("patched")');
  assert.equal(install(root).stdout, "");
  assert.equal(install(app).stdout.trim(), "patched");
});

test("CI installs candidates before connected dependencies and shares them with release runners", async (t) => {
  const githubRoot = path.resolve(scriptRoot, "../../../../.github");
  if (!existsSync(githubRoot)) {
    t.skip("Standalone exports do not contain monorepo workflows");
    return;
  }
  const { parse } = createRequire(import.meta.url)("yaml");
  const workflow = async (filename) => parse(await readFile(path.join(githubRoot, "workflows", filename), "utf8"));
  const candidateAction = "./.github/actions/install-antemeridiem";
  for (const filename of ["document-host-checks.yml", "electron-checks.yml", "electron.yml"]) {
    const doc = await workflow(filename);
    for (const [name, job] of Object.entries(doc.jobs)) {
      const steps = job.steps ?? [];
      const install = steps.findIndex((step) => /\bnpm ci\b/.test(step.run ?? ""));
      if (install < 0) continue;
      const candidates = steps.findIndex((step) => step.uses === candidateAction);
      assert.ok(candidates >= 0 && candidates < install, `${filename}:${name} must install candidates first`);
      assert.ok(!steps.some((step) => /antemeridiem\s+ci\b/.test(step.run ?? "")), `${filename}:${name} performs a registry-only shared-app install`);
    }
  }
  const release = await workflow("electron.yml");
  const upload = release.jobs["prepare-assets"].steps.find((step) =>
    step.uses?.startsWith("actions/upload-artifact@") && step.with?.name === "antemeridiem-dependency-candidates",
  );
  assert.ok(upload, "Linux must upload the dependency candidates");
  for (const name of ["prepare-assets", "build", "build-windows"]) {
    const step = release.jobs[name].steps.find((step) => step.uses === candidateAction);
    assert.equal(step.with?.["require-release-hashes"], "true", `${name} must require committed release hashes`);
  }
  for (const name of ["build", "build-windows"]) {
    const steps = release.jobs[name].steps;
    const download = steps.findIndex((step) => step.uses?.startsWith("actions/download-artifact@") && step.with?.name === upload.with.name);
    const install = steps.findIndex((step) => step.uses === candidateAction);
    assert.ok(download >= 0 && download < install, `${name} must download candidates before installing them`);
    assert.equal(steps[download].with.path, steps[install].with["candidates-directory"]);
  }
});
