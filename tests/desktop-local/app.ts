import { chromium, type Browser } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import path from "node:path";

const appDir = path.resolve(
  `out/local/Ante Meridiem-${process.platform}-${process.arch}`,
);
export const resources =
  process.platform === "darwin"
    ? path.join(appDir, "Ante Meridiem.app/Contents/Resources")
    : path.join(appDir, "resources");
const executable =
  process.env.MERIDIEM_LOCAL_EXECUTABLE ||
  (process.platform === "darwin"
    ? path.join(appDir, "Ante Meridiem.app/Contents/MacOS/Ante Meridiem")
    : path.join(
        appDir,
        process.platform === "win32" ? "Ante Meridiem.exe" : "Ante Meridiem",
      ));

// Use the renderer's CDP endpoint. Packaged fuses keep the Node inspector off.
export const launch = async (profile: string) => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    MERIDIEM_LOCAL_USER_DATA: profile,
  };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(
    executable,
    ["--remote-debugging-port=0", "--host-resolver-rules=MAP * ~NOTFOUND"],
    {
      env,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let browser: Browser | undefined;
  try {
    const endpoint = await new Promise<string>((resolve, reject) => {
      let stderr = "";
      const timer = setTimeout(
        () =>
          reject(
            new Error(
              `Packaged app did not expose CDP: ${stderr.slice(-1500)}`,
            ),
          ),
        20_000,
      );
      child.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.once("exit", (code) => {
        clearTimeout(timer);
        reject(
          new Error(`Packaged app exited (${code}): ${stderr.slice(-1500)}`),
        );
      });
      child.stderr!.on("data", (data) => {
        stderr += String(data);
        const address = stderr.match(
          /DevTools listening on (ws:\/\/[^\s]+)/,
        )?.[1];
        if (address) {
          clearTimeout(timer);
          resolve(address);
        }
      });
    });
    browser = await chromium.connectOverCDP(endpoint);
    const context = browser.contexts()[0];
    const page = context.pages()[0] ?? (await context.waitForEvent("page"));
    const errors: string[] = [];
    const requests: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // Playwright routing can stall Electron's file: iframe navigations.
    // Block web traffic in Chromium while observing requests across the context.
    const session = await context.newCDPSession(page);
    await session.send("Network.enable");
    await session.send("Network.setBlockedURLs", {
      urls: ["http://*", "https://*"],
    });
    context.on("request", (request) => {
      if (/^https?:/.test(request.url())) requests.push(request.url());
    });
    return { page, errors, requests, close: () => close(child, browser) };
  } catch (error) {
    await close(child, browser);
    throw error;
  }
};
const close = async (child: ChildProcess, browser?: Browser) => {
  // The OS can close a beforeunload sheet as SIGTERM is handled. Catch only
  // teardown dialog races, after the test has finished its assertions.
  for (const context of browser?.contexts() ?? []) {
    for (const page of context.pages())
      page.on("dialog", (dialog) => {
        void dialog.dismiss().catch(() => {});
      });
  }
  if (child.pid && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, "exit");
    child.kill("SIGTERM");
    const force = setTimeout(() => child.kill("SIGKILL"), 5_000);
    try {
      await exited;
    } finally {
      clearTimeout(force);
    }
  }
  if (browser?.isConnected()) {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        browser.close(),
        new Promise<void>((resolve) => {
          timeout = setTimeout(resolve, 5_000);
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
  }
};
