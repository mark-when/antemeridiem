import { createForgeConfig } from "./forge.shared.config";

export default createForgeConfig({
  local: true,
  iconsDirectory: ".local-assets/icons",
  main: "products/local/electron/main.ts",
  preload: "products/local/electron/preload.ts",
  renderer: "vite.renderer.local.config.ts",
});
