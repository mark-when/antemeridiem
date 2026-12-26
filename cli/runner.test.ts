import crypto from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createPosixLauncher, createWindowsLauncher } from "./launchers";
import { buildAppLaunchCommand } from "./open";
import { EXIT_ERROR, EXIT_OK, EXIT_USAGE, runCli, type CliIO } from "./runner";
import { encodeClientFrame, OPCODE } from "./ws";

const SAMPLE_MW = `title: Test Timeline
#work: #2563eb

2025-01-01: Kickoff #work
2025-02-15 / 2025-02-20: Design Review
`;

const SAMPLE_ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Markwhen//Test//EN
BEGIN:VEVENT
UID:test-event-1@markwhen
DTSTART:20250310T090000Z
DTEND:20250310T100000Z
SUMMARY:Team Sync
DESCRIPTION:Weekly planning meeting
END:VEVENT
END:VCALENDAR
`;

const MINIMAL_VIEW_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Minimal View</title>
</head>
<body>
  <div id="app"></div>
</body>
</html>
`;

function createCaptureIO(overrides: CliIO = {}) {
  let stdoutText = "";
  let stderrText = "";
  const io: CliIO = {
    stdout: (chunk) => {
      stdoutText += chunk;
    },
    stderr: (chunk) => {
      stderrText += chunk;
    },
    ...overrides,
  };
  return {
    io,
    get stdout() {
      return stdoutText;
    },
    get stderr() {
      return stderrText;
    },
  };
}

function httpGet(url: string): Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString("utf8"),
            headers: res.headers,
          });
        });
      })
      .on("error", reject);
  });
}

interface TestWsClient {
  sendJson(obj: unknown): void;
  nextJson(timeoutMs?: number): Promise<any>;
  close(): void;
}

function connectWsJson(wsUrl: string): Promise<TestWsClient> {
  const parsed = new URL(wsUrl);
  const port = Number(parsed.port);
  const host = parsed.hostname;
  const pathname = parsed.pathname;

  return new Promise((resolve, reject) => {
    const socket = net.connect({ host, port });
    const key = crypto.randomBytes(16).toString("base64");
    let headerBuf = Buffer.alloc(0);
    let handshakeDone = false;
    let frameBuf = Buffer.alloc(0);
    const messages: any[] = [];
    const waiters: Array<(msg: any) => void> = [];

    const deliver = (msg: any) => {
      const waiter = waiters.shift();
      if (waiter) waiter(msg);
      else messages.push(msg);
    };

    const drainServerFrames = () => {
      while (frameBuf.length >= 2) {
        const b0 = frameBuf[0];
        const b1 = frameBuf[1];
        const opcode = b0 & 0x0f;
        let len = b1 & 0x7f;
        let headerLen = 2;
        if (len === 126) {
          if (frameBuf.length < 4) return;
          len = frameBuf.readUInt16BE(2);
          headerLen = 4;
        } else if (len === 127) {
          if (frameBuf.length < 10) return;
          len = Number(frameBuf.readBigUInt64BE(2));
          headerLen = 10;
        }
        if (frameBuf.length < headerLen + len) return;
        const payload = frameBuf.subarray(headerLen, headerLen + len);
        frameBuf = frameBuf.subarray(headerLen + len);
        if (opcode === OPCODE.TEXT) {
          deliver(JSON.parse(payload.toString("utf8")));
        }
      }
    };

    socket.on("error", (err) => {
      if (!handshakeDone) reject(err);
    });

    socket.once("connect", () => {
      socket.write(
        [
          `GET ${pathname} HTTP/1.1`,
          `Host: ${host}:${port}`,
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Key: ${key}`,
          "Sec-WebSocket-Version: 13",
          "",
          "",
        ].join("\r\n"),
      );
    });

    socket.on("data", (chunk: Buffer) => {
      if (!handshakeDone) {
        headerBuf = Buffer.concat([headerBuf, chunk]);
        const idx = headerBuf.indexOf("\r\n\r\n");
        if (idx === -1) return;
        const headersText = headerBuf.subarray(0, idx).toString("utf8");
        if (!headersText.includes("101 Switching Protocols")) {
          reject(new Error(`WebSocket upgrade failed: ${headersText}`));
          return;
        }
        handshakeDone = true;
        frameBuf = headerBuf.subarray(idx + 4);
        drainServerFrames();

        resolve({
          sendJson(obj: unknown) {
            socket.write(
              encodeClientFrame(
                OPCODE.TEXT,
                Buffer.from(JSON.stringify(obj), "utf8"),
              ),
            );
          },
          nextJson(timeoutMs = 3000): Promise<any> {
            const existing = messages.shift();
            if (existing !== undefined) return Promise.resolve(existing);
            return new Promise((res, rej) => {
              const timer = setTimeout(() => {
                const i = waiters.indexOf(onMsg);
                if (i >= 0) waiters.splice(i, 1);
                rej(new Error("Timed out waiting for JSON WebSocket message"));
              }, timeoutMs);
              const onMsg = (m: any) => {
                clearTimeout(timer);
                res(m);
              };
              waiters.push(onMsg);
            });
          },
          close() {
            socket.destroy();
          },
        });
        return;
      }

      frameBuf = Buffer.concat([frameBuf, chunk]);
      drainServerFrames();
    });
  });
}

describe("mw CLI runner", () => {
  const tempDirs: string[] = [];

  function makeTempWorkspace() {
    const dir = mkdtempSync(path.join(os.tmpdir(), "mw-cli-test-"));
    tempDirs.push(dir);
    const viewsDir = path.join(dir, "views");
    for (const id of ["timeline", "calendar", "resume"]) {
      mkdirSync(path.join(viewsDir, id), { recursive: true });
      writeFileSync(
        path.join(viewsDir, id, "index.html"),
        MINIMAL_VIEW_HTML.replace("Minimal View", `Bundled ${id}`),
        "utf8",
      );
    }
    const mwFile = path.join(dir, "sample.mw");
    writeFileSync(mwFile, SAMPLE_MW, "utf8");
    const icsFile = path.join(dir, "sample.ics");
    writeFileSync(icsFile, SAMPLE_ICS, "utf8");
    return { dir, viewsDir, mwFile, icsFile };
  }

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  describe("global flags and usage errors", () => {
    it("prints help on --help with exit 0", async () => {
      const cap = createCaptureIO();
      const code = await runCli(["--help"], cap.io);
      expect(code).toBe(EXIT_OK);
      expect(cap.stdout).toContain("Usage: mw");
      expect(cap.stderr).toBe("");
    });

    it("prints version with default app name and MW_APP_NAME override", async () => {
      const cap1 = createCaptureIO({ version: "2.3.4", env: {} });
      expect(await runCli(["--version"], cap1.io)).toBe(EXIT_OK);
      expect(cap1.stdout).toBe("mw 2.3.4 (Ante Meridiem)\n");

      const cap2 = createCaptureIO({
        version: "2.3.4",
        env: { MW_APP_NAME: "Meridiem" },
      });
      expect(await runCli(["-v"], cap2.io)).toBe(EXIT_OK);
      expect(cap2.stdout).toBe("mw 2.3.4 (Meridiem)\n");
    });

    it("returns exit 2 on missing command, unknown command, or unknown global flag", async () => {
      const c1 = createCaptureIO();
      expect(await runCli([], c1.io)).toBe(EXIT_USAGE);
      expect(c1.stderr).toContain("Missing command");

      const c2 = createCaptureIO();
      expect(await runCli(["bogus"], c2.io)).toBe(EXIT_USAGE);
      expect(c2.stderr).toContain("Unknown command: bogus");

      const c3 = createCaptureIO();
      expect(await runCli(["--bogus"], c3.io)).toBe(EXIT_USAGE);
      expect(c3.stderr).toContain("Unknown option: --bogus");
    });
  });

  describe("parse", () => {
    it("parses file and stdin to stdout and supports -o with nested parent dirs", async () => {
      const { dir, mwFile } = makeTempWorkspace();

      const capFile = createCaptureIO({ cwd: dir });
      expect(await runCli(["parse", mwFile, "--pretty"], capFile.io)).toBe(
        EXIT_OK,
      );
      const parsed = JSON.parse(capFile.stdout);
      expect(parsed).toBeTruthy();
      expect(capFile.stdout).toContain("\n  ");

      const outPath = path.join(dir, "nested/output/parsed.json");
      const capStdin = createCaptureIO({
        cwd: dir,
        readStdin: async () => SAMPLE_MW,
      });
      expect(
        await runCli(
          [
            "parse",
            "-",
            "--transformed",
            "--sort",
            "asc",
            "--tag",
            "work",
            "--untagged",
            "-o",
            outPath,
          ],
          capStdin.io,
        ),
      ).toBe(EXIT_OK);
      expect(capStdin.stdout).toBe("");
      expect(existsSync(outPath)).toBe(true);
      expect(() => JSON.parse(readFileSync(outPath, "utf8"))).not.toThrow();
    });

    it("returns exit 1 on missing file and exit 2 on invalid --sort", async () => {
      const { dir, mwFile } = makeTempWorkspace();

      const cMissing = createCaptureIO({ cwd: dir });
      expect(await runCli(["parse", "does-not-exist.mw"], cMissing.io)).toBe(
        EXIT_ERROR,
      );
      expect(cMissing.stderr).toContain("File not found");

      const cBadSort = createCaptureIO({ cwd: dir });
      expect(await runCli(["parse", mwFile, "--sort", "sideways"], cBadSort.io)).toBe(
        EXIT_USAGE,
      );
      expect(cBadSort.stderr).toContain("Invalid --sort");
    });
  });

  describe("render", () => {
    it("renders bundled HTML view, custom HTML template, JSON, and ICS formats", async () => {
      const { dir, viewsDir, mwFile } = makeTempWorkspace();

      // Bundled HTML view
      const capHtml = createCaptureIO({ cwd: dir, viewsDir });
      expect(
        await runCli(
          [
            "render",
            mwFile,
            "--view",
            "calendar",
            "--theme",
            "dark",
            "--title",
            "Custom Title",
          ],
          capHtml.io,
        ),
      ).toBe(EXIT_OK);
      expect(capHtml.stdout).toContain("Custom Title");
      expect(capHtml.stdout).toContain("__markwhen_initial_state");

      // Preferred view from header when --view is omitted
      const preferredMw = path.join(dir, "resume.mw");
      writeFileSync(
        preferredMw,
        "preferredView: resume\n\n2025-01-01: Role\n",
        "utf8",
      );
      const capPreferred = createCaptureIO({ cwd: dir, viewsDir });
      expect(await runCli(["render", preferredMw], capPreferred.io)).toBe(
        EXIT_OK,
      );
      expect(capPreferred.stdout).toContain("Bundled resume");

      // Custom HTML template file
      const customHtmlPath = path.join(dir, "custom-view.html");
      writeFileSync(
        customHtmlPath,
        "<!doctype html><html><head><title>Custom</title></head><body>CUSTOM_MARKER</body></html>",
        "utf8",
      );
      const outHtml = path.join(dir, "rendered/out.html");
      const capCustom = createCaptureIO({ cwd: dir, viewsDir });
      expect(
        await runCli(
          ["render", mwFile, "--view", customHtmlPath, "-o", outHtml],
          capCustom.io,
        ),
      ).toBe(EXIT_OK);
      const renderedCustom = readFileSync(outHtml, "utf8");
      expect(renderedCustom).toContain("CUSTOM_MARKER");
      expect(renderedCustom).toContain("__markwhen_initial_state");

      // JSON format
      const capJson = createCaptureIO({ cwd: dir, viewsDir });
      expect(
        await runCli(["render", mwFile, "--format", "json"], capJson.io),
      ).toBe(EXIT_OK);
      expect(() => JSON.parse(capJson.stdout)).not.toThrow();

      // ICS format
      const capIcs = createCaptureIO({ cwd: dir, viewsDir });
      expect(
        await runCli(["render", mwFile, "--format", "ics"], capIcs.io),
      ).toBe(EXIT_OK);
      expect(capIcs.stdout).toContain("BEGIN:VCALENDAR");
      expect(capIcs.stdout).toContain("END:VCALENDAR");
    });

    it("rejects unsupported formats like pdf/png/svg with exit 2 and helpful error", async () => {
      const { dir, viewsDir, mwFile } = makeTempWorkspace();
      for (const fmt of ["pdf", "png", "svg"]) {
        const cap = createCaptureIO({ cwd: dir, viewsDir });
        expect(await runCli(["render", mwFile, "--format", fmt], cap.io)).toBe(
          EXIT_USAGE,
        );
        expect(cap.stderr).toContain(`Unsupported format "${fmt}"`);
        expect(cap.stderr).toContain("html, json, ics");
      }
    });
  });

  describe("convert", () => {
    it("infers direction from file extensions and supports stdin with explicit flags", async () => {
      const { dir, mwFile, icsFile } = makeTempWorkspace();

      // .mw -> .ics
      const capToIcs = createCaptureIO({ cwd: dir });
      expect(await runCli(["convert", mwFile], capToIcs.io)).toBe(EXIT_OK);
      expect(capToIcs.stdout).toContain("BEGIN:VCALENDAR");

      // .ics -> .mw
      const capToMw = createCaptureIO({ cwd: dir });
      expect(await runCli(["convert", icsFile], capToMw.io)).toBe(EXIT_OK);
      expect(capToMw.stdout).toContain("Team Sync");

      // stdin with explicit --from / --to
      const capStdin = createCaptureIO({
        cwd: dir,
        readStdin: async () => SAMPLE_ICS,
      });
      expect(
        await runCli(["convert", "-", "--from", "ics", "--to", "mw"], capStdin.io),
      ).toBe(EXIT_OK);
      expect(capStdin.stdout).toContain("Team Sync");

      // stdin without flags -> exit 2
      const capMissingFlags = createCaptureIO({
        cwd: dir,
        readStdin: async () => SAMPLE_ICS,
      });
      expect(await runCli(["convert", "-"], capMissingFlags.io)).toBe(
        EXIT_USAGE,
      );
      expect(capMissingFlags.stderr).toContain("--from");
    });
  });

  describe("check", () => {
    it("exits 0 on valid document in human and JSON modes", async () => {
      const { dir, mwFile } = makeTempWorkspace();

      const capHuman = createCaptureIO({ cwd: dir });
      expect(await runCli(["check", mwFile], capHuman.io)).toBe(EXIT_OK);
      expect(capHuman.stdout).toContain("OK:");

      const capQuiet = createCaptureIO({ cwd: dir });
      expect(await runCli(["check", mwFile, "-q"], capQuiet.io)).toBe(EXIT_OK);
      expect(capQuiet.stdout).toBe("");

      const capJson = createCaptureIO({ cwd: dir });
      expect(await runCli(["check", mwFile, "--json"], capJson.io)).toBe(
        EXIT_OK,
      );
      const parsed = JSON.parse(capJson.stdout);
      expect(parsed.ok).toBe(true);
      expect(parsed.eventCount).toBeGreaterThanOrEqual(2);
      expect(Array.isArray(parsed.diagnostics)).toBe(true);
    });

    it("exits 1 and reports diagnostics on invalid document in human and JSON modes", async () => {
      const { dir } = makeTempWorkspace();
      const brokenFile = path.join(dir, "broken.mw");
      writeFileSync(
        brokenFile,
        "title: [unclosed\n---\n2025-01-01: Event\n",
        "utf8",
      );

      const capHuman = createCaptureIO({ cwd: dir });
      expect(await runCli(["check", brokenFile], capHuman.io)).toBe(EXIT_ERROR);
      expect(capHuman.stdout).toContain(`${brokenFile}:2:`);

      const capJson = createCaptureIO({ cwd: dir });
      expect(await runCli(["check", brokenFile, "--json"], capJson.io)).toBe(
        EXIT_ERROR,
      );
      const parsed = JSON.parse(capJson.stdout);
      expect(parsed.ok).toBe(false);
      expect(parsed.diagnostics.some((d: any) => d.type === "error")).toBe(true);
    });
  });

  describe("open", () => {
    it("resolves paths and invokes launcher with MW_APP_PATH, and allows zero paths", async () => {
      const { dir, mwFile } = makeTempWorkspace();
      const launches: Array<{ app: string; files: string[] }> = [];

      const cap = createCaptureIO({
        cwd: dir,
        env: { MW_APP_PATH: "/Applications/Ante Meridiem.app" },
        platform: "darwin",
        launchApp: (app, files) => {
          launches.push({ app, files });
        },
      });

      expect(await runCli(["open", "sample.mw"], cap.io)).toBe(EXIT_OK);
      expect(await runCli(["open"], cap.io)).toBe(EXIT_OK);
      expect(launches).toEqual([
        { app: "/Applications/Ante Meridiem.app", files: [mwFile] },
        { app: "/Applications/Ante Meridiem.app", files: [] },
      ]);
    });

    it("returns exit 1 for missing files or undiscovered desktop app", async () => {
      const { dir } = makeTempWorkspace();

      const cMissing = createCaptureIO({
        cwd: dir,
        env: { MW_APP_PATH: "/Applications/Ante Meridiem.app" },
        launchApp: () => {},
      });
      expect(await runCli(["open", "nope.mw"], cMissing.io)).toBe(EXIT_ERROR);
      expect(cMissing.stderr).toContain("File not found");

      const cNoApp = createCaptureIO({
        cwd: dir,
        cliDir: dir,
        env: {},
        platform: "linux",
        launchApp: () => {},
      });
      expect(await runCli(["open"], cNoApp.io)).toBe(EXIT_ERROR);
      expect(cNoApp.stderr).toContain("MW_APP_PATH");
    });

    it("builds platform-appropriate launch commands", () => {
      expect(
        buildAppLaunchCommand(
          "/Applications/Ante Meridiem.app",
          ["/tmp/a.mw"],
          "darwin",
        ),
      ).toEqual({
        command: "open",
        args: ["-a", "/Applications/Ante Meridiem.app", "--args", "/tmp/a.mw"],
      });

      expect(
        buildAppLaunchCommand("/Applications/Ante Meridiem.app", [], "darwin"),
      ).toEqual({
        command: "open",
        args: ["-a", "/Applications/Ante Meridiem.app"],
      });

      expect(
        buildAppLaunchCommand(
          "C:\\Program Files\\Ante Meridiem\\Ante Meridiem.exe",
          ["C:\\a.mw"],
          "win32",
        ),
      ).toEqual({
        command: "C:\\Program Files\\Ante Meridiem\\Ante Meridiem.exe",
        args: ["C:\\a.mw"],
      });
    });
  });

  describe("serve", () => {
    it("rejects stdin and invalid port with exit 2", async () => {
      const { dir, viewsDir, mwFile } = makeTempWorkspace();

      const cStdin = createCaptureIO({ cwd: dir, viewsDir });
      expect(await runCli(["serve", "-"], cStdin.io)).toBe(EXIT_USAGE);

      const cBadPort = createCaptureIO({ cwd: dir, viewsDir });
      expect(
        await runCli(["serve", mwFile, "--port", "99999"], cBadPort.io),
      ).toBe(EXIT_USAGE);
    });

    it("serves HTTP HTML, completes LPC WebSocket handshake, and pushes live file updates", async () => {
      const { dir, viewsDir, mwFile } = makeTempWorkspace();
      const abortController = new AbortController();
      const openedUrls: string[] = [];

      let testError: unknown;

      const cap = createCaptureIO({
        cwd: dir,
        viewsDir,
        signal: abortController.signal,
        openBrowser: (url) => {
          openedUrls.push(url);
        },
        onServerReady: async (handle) => {
          let ws: TestWsClient | undefined;
          try {
            // 1. Verify HTTP GET / returns HTML with injected __markwhen_wss_url
            const res = await httpGet(handle.url);
            expect(res.status).toBe(200);
            expect(res.headers["content-type"]).toContain("text/html");
            expect(res.body).toContain(handle.wsUrl);
            expect(res.body).toContain("__markwhen_initial_state");

            // 2. Verify --open called openBrowser with handle.url
            expect(openedUrls).toEqual([handle.url]);

            // 3. Connect WebSocket client and test view-client LPC flow
            ws = await connectWsJson(handle.wsUrl);

            ws.sendJson({
              id: "markwhen_req_app",
              type: "appState",
              request: true,
            });
            const appResp = await ws.nextJson();
            expect(appResp.id).toBe("markwhen_req_app");
            expect(appResp.type).toBe("appState");
            expect(appResp.response).toBe(true);
            expect(appResp.params.isDark).toBe(true);

            const appPush = await ws.nextJson();
            expect(appPush.id).toMatch(/^markwhen_/);
            expect(appPush.type).toBe("appState");
            expect(appPush.request).toBe(true);
            expect(appPush.params.isDark).toBe(true);

            ws.sendJson({
              id: "markwhen_req_mw",
              type: "markwhenState",
              request: true,
            });
            const mwResp = await ws.nextJson();
            expect(mwResp.id).toBe("markwhen_req_mw");
            expect(mwResp.type).toBe("markwhenState");
            expect(mwResp.response).toBe(true);
            expect(mwResp.params.rawText).toContain("Kickoff");

            const mwPush = await ws.nextJson();
            expect(mwPush.type).toBe("markwhenState");
            expect(mwPush.request).toBe(true);
            expect(mwPush.params.rawText).toContain("Kickoff");

            // 4. Interaction request from view receives clean response ack
            ws.sendJson({
              id: "markwhen_hover_1",
              type: "setHoveringPath",
              request: true,
              params: { pageFiltered: [0] },
            });
            const hoverAck = await ws.nextJson();
            expect(hoverAck).toEqual({
              id: "markwhen_hover_1",
              type: "setHoveringPath",
              response: true,
            });

            // 5. Simulate atomic save (write temp file + rename over watched file)
            const tmpPath = path.join(dir, ".sample.mw.tmp");
            writeFileSync(
              tmpPath,
              `${SAMPLE_MW}\n2025-04-01: Live Reloaded Event\n`,
              "utf8",
            );
            renameSync(tmpPath, mwFile);

            const liveMw = await ws.nextJson(4000);
            const liveApp = await ws.nextJson(4000);
            expect(liveMw.type).toBe("markwhenState");
            expect(liveMw.request).toBe(true);
            expect(liveMw.params.rawText).toContain("Live Reloaded Event");
            expect(liveApp.type).toBe("appState");
            expect(liveApp.request).toBe(true);
          } catch (err) {
            testError = err;
          } finally {
            ws?.close();
            abortController.abort();
          }
        },
      });

      const code = await runCli(
        [
          "serve",
          mwFile,
          "--port",
          "0",
          "--theme",
          "dark",
          "--view",
          "timeline",
          "--open",
        ],
        cap.io,
      );

      if (testError) {
        throw testError;
      }
      expect(code).toBe(EXIT_OK);
      expect(cap.stderr).toContain("Serving");
    });
  });

  describe("launcher templates", () => {
    it("generates POSIX and Windows launchers with configurable relative node path", () => {
      const sh = createPosixLauncher({
        appName: "Meridiem",
        nodeRelativePath: "../sync-agent/node",
      });
      expect(sh).toContain("#!/bin/sh");
      expect(sh).toContain("readlink");
      expect(sh).toContain("MW_APP_NAME='Meridiem'");
      expect(sh).toContain('NODE_BIN="$SCRIPT_DIR/../sync-agent/node"');
      expect(sh).toContain('exec "$NODE_BIN" "$SCRIPT_DIR/./cli.mjs" "$@"');

      const cmd = createWindowsLauncher({
        appName: "Ante Meridiem",
        windowsNodeRelativePath: "..\\sync-agent\\node.exe",
      });
      expect(cmd).toContain("@echo off");
      expect(cmd).toContain("%~dp0");
      expect(cmd).toContain("MW_APP_NAME=Ante Meridiem");
      expect(cmd).toContain("..\\sync-agent\\node.exe");
      expect(cmd).toContain("%*");
      expect(cmd).toContain("%ERRORLEVEL%");
    });
  });
});
