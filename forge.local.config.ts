import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createForgeConfig } from "./forge.shared.config";

const root = fileURLToPath(new URL(".", import.meta.url));
const { version } = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
) as { version: string };

export default createForgeConfig({
  local: true,
  iconsDirectory: ".local-assets/icons",
  main: "products/local/electron/main.ts",
  preload: "products/local/electron/preload.ts",
  renderer: "vite.renderer.local.config.ts",
  squirrel: (arch) => ({
    name: "antemeridiem",
    authors: "Markwhen",
    description: "Ante Meridiem desktop app",
    setupExe: `AnteMeridiem-${version}-win32-${arch}-Setup.exe`,
    noDelta: true,
    noMsi: true,
    setupIcon: path.join(root, ".local-assets/icons/icon.ico"),
  }),
});
