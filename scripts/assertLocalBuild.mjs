import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const cloudOnlyMarkers = [
  "Cloud command was not confirmed within",
  "This document is not provided by Cloud Documents",
  "mark-when/commands/main/commands.json",
  "markwhen/views.mw.json",
  "/api/geo",
];

const filesUnder = async (directory) => {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const child = path.join(directory, entry.name);
      return entry.isDirectory() ? filesUnder(child) : [child];
    }),
  );
  return files.flat();
};

const buildDirectory = path.resolve(process.argv[2] ?? "dist/local");
const assets = (await filesUnder(buildDirectory)).filter((file) =>
  file.endsWith(".js"),
);
const html = await readFile(path.join(buildDirectory, "index.html"), "utf8");
if (/<script\b[^>]*\bsrc=["']https?:\/\//i.test(html)) {
  throw new Error("Local entrypoint loads a remote script");
}
const bundledCloudMarker = await Promise.all(
  assets.map(async (file) => ({
    file,
    source: await readFile(file, "utf8"),
  })),
).then((sources) =>
  sources.find(({ source }) =>
    cloudOnlyMarkers.some((marker) => source.includes(marker)),
  ),
);

if (bundledCloudMarker) {
  throw new Error(
    `Local build contains hosted implementation code: ${bundledCloudMarker.file}`,
  );
}

console.log(
  "Verified: local bundle omits hosted implementations and startup scripts.",
);
