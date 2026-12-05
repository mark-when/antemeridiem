import { access } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(import.meta.resolve("@markwhen/editor"));
await access(entry);
await access(entry.replace(/\.js$/, ".d.ts"));
console.log("Installed editor library and declarations are available.");
