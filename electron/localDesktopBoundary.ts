import type { Plugin } from "vite";

/** Check emitted native modules as well as the separately guarded renderer. */
export const localDesktopBoundary = (): Plugin => ({
  name: "assert-local-desktop-boundary",
  generateBundle(_options, bundle) {
    for (const output of Object.values(bundle)) {
      if (output.type !== "chunk") continue;
      for (const [id, module] of Object.entries(output.modules)) {
        if (!module.renderedLength) continue;
        const normalized = id.replaceAll("\\", "/");
        if (
          normalized.includes("/products/connected/") ||
          normalized.includes("/packages/private/") ||
          /\/electron\/(?:sync[^/]*|electronUpdateController)\.[cm]?[jt]s$/.test(
            normalized,
          )
        ) {
          this.error(`Local desktop contains a connected module: ${id}`);
        }
      }
      if (
        /update-electron-app|sync:|downloads\.markwhen\.com/.test(output.code)
      ) {
        this.error(
          `Local desktop contains connected services: ${output.fileName}`,
        );
      }
    }
  },
});
