import { spawnNpm } from "./npmCommand.mjs";

const env = {
  ...process.env,
  WEB_DEV_PORT: process.env.WEB_DEV_PORT || "5174",
};
delete env.ELECTRON_RUN_AS_NODE;

if (process.argv.includes("--local")) env.MERIDIEM_DESKTOP_PRODUCT = "local";
const child = spawnNpm(["run", "start:electron"], {
  stdio: "inherit",
  env,
});

child.on("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});
