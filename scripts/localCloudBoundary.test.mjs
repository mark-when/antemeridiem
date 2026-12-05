import assert from "node:assert/strict";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build, loadConfigFromFile } from "vite";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
// Local is the default composition; no environment flag selects its source.
const { config } = await loadConfigFromFile(
  { command: "build", mode: "production" },
  path.join(webRoot, "vite.config.ts"),
  webRoot,
);

const root = await realpath(
  await mkdtemp(path.join(os.tmpdir(), "meridiem-cloud-boundary-")),
);
after(() => rm(root, { recursive: true, force: true }));

const cloudModule = path.join(
  webRoot,
  "products/connected/src/CloudDocuments/CollabCloudStorage.ts",
);
const cloudSource = `
  import { CollabCloudStorage } from ${JSON.stringify(cloudModule)};
  const storage = new CollabCloudStorage(
    "/owner/notes.mw", "owner", "viewer", "notes", "notes.mw", 0, undefined, ""
  );
  console.log(storage.storageKey);
`;

// Synthetic modules exercise the real emitted-module guard without requiring
// private implementations or Firebase in an independently installed checkout.
const fixtureModules = () => ({
  name: "boundary-fixture-modules",
  resolveId(id) {
    if (
      id.includes("/products/connected/") ||
      id.replaceAll("\\", "/").includes("/packages/private/") ||
      id === path.join(root, "node_modules/firebase/auth.js")
    )
      return id;
  },
  load(id) {
    if (id === cloudModule)
      return 'export class CollabCloudStorage { storageKey = "fixture-cloud"; }';
    if (id.endsWith("firebaseAccountSessionApi.ts"))
      return 'export const createFirebaseAccountSessionApi = () => ({ read: () => "fixture-session" });';
    if (id.endsWith("accountWireTypes.ts"))
      return "export const accountFromWire = (value) => value;";
    if (id === path.join(root, "node_modules/firebase/auth.js"))
      return 'export const getAuth = () => "fixture-auth";';
  },
});

const buildFixture = async (entry, worker = cloudSource) => {
  await writeFile(path.join(root, "main.js"), entry);
  await writeFile(path.join(root, "worker.js"), worker);
  return build({
    configFile: false,
    root,
    publicDir: false,
    logLevel: "silent",
    resolve: config.resolve,
    // Exercise the guard and worker wiring from the real application config,
    // without loading unrelated UI/PWA plugins into the fixture.
    plugins: [
      fixtureModules(),
      ...config.plugins.filter(
        (plugin) => plugin?.name === "assert-local-cloud-boundary",
      ),
    ],
    worker: {
      ...config.worker,
      plugins: () => [fixtureModules(), ...config.worker.plugins()],
    },
    build: {
      write: false,
      rolldownOptions: { input: path.join(root, "main.js") },
    },
  });
};

const cloudBoundaryError = (error) => {
  assert.match(error.message, /Local build contains Cloud Documents module:/);
  assert.ok(error.message.includes("CloudDocuments/CollabCloudStorage.ts"));
  return true;
};

test("rejects Cloud Documents in the main bundle", async () => {
  await assert.rejects(buildFixture(cloudSource), cloudBoundaryError);
});

test("rejects Cloud Documents in a worker bundle", async () => {
  await assert.rejects(
    buildFixture(
      'new Worker(new URL("./worker.js", import.meta.url), { type: "module" });',
    ),
    cloudBoundaryError,
  );
});

test("rejects Cloud Documents in an inline worker", async () => {
  await assert.rejects(
    buildFixture(
      'import Worker from "./worker.js?worker&inline"; new Worker();',
    ),
    cloudBoundaryError,
  );
});

test("allows a local worker", async () => {
  const result = await buildFixture(
    'new Worker(new URL("./worker.js", import.meta.url), { type: "module" });',
    'self.postMessage("local-worker-boundary-check");',
  );
  assert.ok(
    result.output.some((output) =>
      String(output.code ?? output.source).includes(
        "local-worker-boundary-check",
      ),
    ),
  );
});

const firebaseSource = `
  import { getAuth } from ${JSON.stringify(path.join(root, "node_modules/firebase/auth.js"))};
  console.log(getAuth());
`;
const hostedBoundaryError = (error) => {
  assert.match(error.message, /Local build contains hosted service module:/);
  return true;
};

test("rejects Firebase in the main bundle", async () => {
  await assert.rejects(buildFixture(firebaseSource), hostedBoundaryError);
});

test("rejects Firebase in a worker bundle", async () => {
  await assert.rejects(
    buildFixture(
      'new Worker(new URL("./worker.js", import.meta.url), { type: "module" });',
      firebaseSource,
    ),
    hostedBoundaryError,
  );
});

test("rejects hosted session implementation imports", async () => {
  const module = path.join(
    webRoot,
    "products/connected/src/HostedServices/firebaseAccountSessionApi.ts",
  );
  await assert.rejects(
    buildFixture(`
    import { createFirebaseAccountSessionApi } from ${JSON.stringify(module)};
    createFirebaseAccountSessionApi(() => undefined).read();
  `),
    hostedBoundaryError,
  );
});

test("rejects connected account payload adapters outside Cloud Documents", async () => {
  const module = path.join(
    webRoot,
    "products/connected/src/HostedServices/accountWireTypes.ts",
  );
  const source = `
    import { accountFromWire } from ${JSON.stringify(module)};
    console.log(accountFromWire({ token: "private", uid: "viewer" }));
  `;
  await assert.rejects(buildFixture(source), hostedBoundaryError);
  await assert.rejects(
    buildFixture(
      'new Worker(new URL("./worker.js", import.meta.url), { type: "module" });',
      source,
    ),
    hostedBoundaryError,
  );
});

test("rejects private sibling implementations after package separation", async () => {
  const privateModule = path.join(
    root,
    "packages/private/service/accountWireTypes.ts",
  );
  const source = `import { accountFromWire } from ${JSON.stringify(privateModule)};
    console.log(accountFromWire({ uid: "viewer" }));`;
  await assert.rejects(buildFixture(source), hostedBoundaryError);
  await assert.rejects(
    buildFixture(
      'new Worker(new URL("./worker.js", import.meta.url), { type: "module" });',
      source,
    ),
    hostedBoundaryError,
  );
});
