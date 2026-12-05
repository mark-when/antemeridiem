import type { ConfigEnv } from "vite";
import { pluginExposeRenderer } from "./vite.base.config.ts";
import { defineConfig, mergeConfig, type UserConfigExport } from "vite";
// https://vitejs.dev/config
export const createDesktopRendererConfig = (baseConfig: UserConfigExport) =>
  defineConfig(async (env) => {
    const forgeEnv = env as ConfigEnv<"renderer">;
    const { root, mode, forgeConfigSelf } = forgeEnv;
    const name = forgeConfigSelf.name ?? "";
    const resolvedBaseConfig = await (typeof baseConfig === "function"
      ? baseConfig(env)
      : baseConfig);
    return mergeConfig(resolvedBaseConfig, {
      root,
      mode,
      base: "./",
      build: {
        outDir: `.vite/build/${name}`,
      },
      plugins: [pluginExposeRenderer(name)],
      resolve: {
        // Workspace exports contain paths relative to their real source tree.
        preserveSymlinks: false,
      },
      clearScreen: false,
    });
  });
