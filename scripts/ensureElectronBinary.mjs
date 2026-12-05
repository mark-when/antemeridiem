import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const electronDir = path.join(projectRoot, "node_modules", "electron");
const electronPathFile = path.join(electronDir, "path.txt");

function fail(message) {
  console.error(`[electron] ${message}`);
  console.error("[electron] Run `npm rebuild electron` from packages/public/antemeridiem, then retry `npm start`.");
  process.exit(1);
}

if (!existsSync(electronPathFile)) {
  fail("Electron is installed without path.txt.");
}

const relativeBinaryPath = readFileSync(electronPathFile, "utf8").trim();
const binaryPath = path.join(electronDir, "dist", relativeBinaryPath);

if (!existsSync(binaryPath)) {
  fail(`Missing Electron binary for ${process.platform}/${process.arch}: ${binaryPath}`);
}
