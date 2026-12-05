import { spawnNpm } from "./npmCommand.mjs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const command = process.argv[2];
if (!["package", "make"].includes(command))
  throw new Error("Expected package or make");
const temporary = await mkdtemp(path.join(os.tmpdir(), "meridiem-package-"));
const receipt = path.join(temporary, "completed.json");
try {
  const child = spawnNpm(
    ["exec", "--", "electron-forge", command, ...process.argv.slice(3)],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        MERIDIEM_DESKTOP_PRODUCT: "local",
        MERIDIEM_LOCAL_PACKAGE_RECEIPT: receipt,
      },
    },
  );
  const code = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (signal) reject(new Error(`Forge terminated: ${signal}`));
      else resolve(code ?? 1);
    });
  });
  if (code) process.exitCode = code;
  else {
    const result = await readFile(receipt, "utf8")
      .then(JSON.parse)
      .catch(() => undefined);
    if (!result?.outputPaths?.length)
      throw new Error(
        "Forge exited without completing a package. Use Node 24 LTS; Node 26 can exit during Electron archive extraction.",
      );
    console.log(`Packaged local app: ${result.outputPaths.join(", ")}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await rm(temporary, { recursive: true, force: true });
}
