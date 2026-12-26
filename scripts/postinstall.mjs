import { realpathSync } from "node:fs";

// npm also runs this hook when a parent app installs us as a file: link.
// Only our own install provides the dependencies these patches target.
const installRoot = process.env.npm_config_local_prefix;
if (!installRoot || realpathSync(installRoot) === realpathSync(".")) {
  await import("patch-package/index.js");
}
