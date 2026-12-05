import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const connectedRoot = path.join(root, "products/connected");
const localPackage = JSON.parse(
  await readFile(path.join(root, "package.json"), "utf8"),
);
const hasConnectedProduct = existsSync(
  path.join(connectedRoot, "package.json"),
);
const connectedPackage = hasConnectedProduct
  ? JSON.parse(await readFile(path.join(connectedRoot, "package.json"), "utf8"))
  : { name: "@markwhen/meridiem-connected", dependencies: {} };
const applicationPrefix = `${localPackage.name}/`;

const filesUnder = async (directory) => {
  const entries = await readdir(directory, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((entry) => {
        const child = path.join(directory, entry.name);
        return entry.isDirectory() ? filesUnder(child) : [child];
      }),
    )
  ).flat();
};

const sourceFiles = async (directory) =>
  (await filesUnder(directory)).filter((file) => /\.(?:ts|vue)$/.test(file));

const moduleSpecifiers = async (file) => {
  let source = await readFile(file, "utf8");
  const styleImports = file.endsWith(".vue")
    ? [...source.matchAll(/@(?:reference|import)\s+["']([^"']+)["']/g)].map(
        (match) => match[1],
      )
    : [];
  if (file.endsWith(".vue")) {
    source = [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
      .map((match) => match[1])
      .join("\n");
  }
  const parsed = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const imports = [...styleImports];
  const visit = (node) => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      imports.push(node.moduleSpecifier.text);
    }
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === "require")) &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      imports.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(parsed);
  return imports;
};

const isWithin = (directory, file) =>
  file === directory || file.startsWith(`${directory}${path.sep}`);

const checkProviderImport = (file, specifier) => {
  const context = `${path.relative(root, file)} imports ${specifier}`;
  if (specifier.startsWith(applicationPrefix)) {
    const subpath = `./${specifier.slice(applicationPrefix.length)}`;
    assert.ok(Object.hasOwn(localPackage.exports, subpath), context);
  } else if (specifier.startsWith(".")) {
    assert.ok(
      isWithin(connectedRoot, path.resolve(path.dirname(file), specifier)),
      context,
    );
  } else {
    const dependency = specifier.startsWith("@")
      ? specifier.split("/").slice(0, 2).join("/")
      : specifier.split("/")[0];
    assert.ok(
      Object.hasOwn(connectedPackage.dependencies, dependency),
      context,
    );
  }
};

test(
  "connected source consumes only declared application exports and dependencies",
  { skip: !hasConnectedProduct },
  async () => {
    for (const file of [
      path.join(connectedRoot, "main.ts"),
      ...(await sourceFiles(path.join(connectedRoot, "src"))),
    ]) {
      // Integration tests deliberately inspect shared stores and components.
      if (/\.(?:test|spec)\.ts$/.test(file)) continue;
      for (const specifier of await moduleSpecifiers(file)) {
        checkProviderImport(file, specifier);
      }
    }
  },
);

test("the provider boundary rejects private-source and undeclared subpath imports", () => {
  const file = path.join(connectedRoot, "src/example.ts");
  for (const specifier of [
    "@/Documents/documentHost",
    "../../../src/Documents/documentHost",
    `${applicationPrefix}internal/not-exported`,
    "undeclared-provider-sdk",
  ]) {
    assert.throws(() => checkProviderImport(file, specifier), {
      name: "AssertionError",
    });
  }
});

test("shared application source never imports connected implementations", async () => {
  for (const file of [
    ...(await sourceFiles(path.join(root, "src"))),
    ...(await sourceFiles(path.join(root, "products/local"))),
  ]) {
    for (const specifier of await moduleSpecifiers(file)) {
      const resolved = specifier.startsWith("@/")
        ? path.join(root, "src", specifier.slice(2))
        : specifier.startsWith(".")
          ? path.resolve(path.dirname(file), specifier)
          : undefined;
      assert.ok(
        !specifier.startsWith(connectedPackage.name) &&
          (!resolved ||
            (!isWithin(connectedRoot, resolved) &&
              !resolved.replaceAll("\\", "/").includes("/packages/private/"))),
        `${path.relative(root, file)} imports connected code: ${specifier}`,
      );
    }
  }
});

// These transports belong to the connected product even though none require an SDK.
test("shared application source contains no hosted transports, account state, history or sync implementation", async () => {
  const endpoints = [
    "mark-when/commands/main/commands.json",
    "markwhen/views.mw.json",
    "/api/geo",
    "/api/history/",
    "MarkwhenUser",
    "hasLifetime",
    "subscriptionStatus",
    "DesktopSyncHealth",
    "syncAssociationsFromCheckpoints",
    "pageSelectedVersions",
  ];
  for (const file of await sourceFiles(path.join(root, "src"))) {
    if (/\.(?:test|spec)\.ts$/.test(file)) continue;
    const source = await readFile(file, "utf8");
    for (const endpoint of endpoints) {
      assert.ok(
        !source.includes(endpoint),
        `${path.relative(root, file)} contains hosted transport: ${endpoint}`,
      );
    }
  }
});
