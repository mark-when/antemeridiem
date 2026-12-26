import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs, type ParseArgsConfig } from "node:util";
import {
  buildViewStates,
  checkDocument,
  exportIcal,
  exportJson,
  importIcal,
  renderSelfContainedHtml,
  type CliSort,
  type ThemeMode,
} from "../src/core/index";
import {
  discoverDesktopApp,
  launchDesktopApp,
  openUrlInBrowser,
  type AppLauncher,
} from "./open";
import { startServeServer, type ServeHandle } from "./serve";
import {
  getDefaultCliDir,
  resolveViewTemplate,
  ViewNotFoundError,
  ViewUsageError,
} from "./views";

declare const __MW_CLI_VERSION__: string | undefined;

export const EXIT_OK = 0;
export const EXIT_ERROR = 1;
export const EXIT_USAGE = 2;

export interface CliIO {
  stdout?: (chunk: string) => void;
  stderr?: (chunk: string) => void;
  readStdin?: () => Promise<string>;
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  cliDir?: string;
  viewsDir?: string;
  version?: string;
  launchApp?: AppLauncher;
  openBrowser?: (url: string) => void | Promise<void>;
  onServerReady?: (handle: ServeHandle) => void | Promise<void>;
  signal?: AbortSignal;
}

class UsageError extends Error {
  readonly usage?: string;
  constructor(message: string, usage?: string) {
    super(message);
    this.name = "UsageError";
    this.usage = usage;
  }
}

class RuntimeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RuntimeError";
  }
}

const VALID_SORTS = new Set<string>(["none", "asc", "desc"]);
const VALID_THEMES = new Set<string>(["light", "dark"]);
const VALID_RENDER_FORMATS = new Set<string>(["html", "json", "ics"]);
const VALID_CONVERT_FORMATS = new Set<string>(["ics", "mw"]);
const ICAL_EXTENSIONS = new Set<string>([".ics", ".ical", ".ifb", ".icalendar"]);

const MAIN_HELP = `Usage: mw [options] <command> [args]

Commands:
  parse <file|->     Parse a Markwhen document and output JSON
  render <file|->    Render a Markwhen document to HTML, JSON, or ICS
  serve <file>       Serve a live-reloading view over HTTP and WebSocket
  convert <file|->   Convert between Markwhen (.mw) and iCalendar (.ics)
  check <file|->     Validate a Markwhen document and report diagnostics
  open [path...]     Open file(s) or focus the desktop application

Global options:
  -h, --help         Show help
  -v, --version      Show version information
  -q, --quiet        Suppress informational log messages

Run "mw <command> --help" for command-specific options.
`;

const COMMAND_HELP: Record<string, string> = {
  parse: `Usage: mw parse <file|-> [options]

Parse a Markwhen document and output JSON.

Options:
  -o, --out <path>          Write output to file instead of stdout
  --pretty                  Pretty-print JSON output
  --transformed             Output transformed event tree instead of raw parse
  --sort <none|asc|desc>    Sort events (default: none)
  --tag <name>              Filter by tag (repeatable)
  --untagged                Include untagged events when filtering by tags
  -q, --quiet               Suppress informational output
  -h, --help                Show help
`,
  render: `Usage: mw render <file|-> [options]

Render a Markwhen document to self-contained HTML, JSON, or ICS.

Options:
  --view <id|path>          Bundled view (timeline, calendar, resume) or HTML path
  --format <html|json|ics>  Output format (default: html)
  -o, --out <path>          Write output to file instead of stdout
  --theme <light|dark>      Color theme (default: light)
  --title <str>             Document title override
  --favicon <url>           Favicon URL override
  --sort <none|asc|desc>    Sort events (default: none)
  --tag <name>              Filter by tag (repeatable)
  --untagged                Include untagged events when filtering by tags
  -q, --quiet               Suppress informational output
  -h, --help                Show help
`,
  serve: `Usage: mw serve <file> [options]

Serve a live-reloading Markwhen view over single-port HTTP + WebSocket.

Options:
  --view <id|path>          Bundled view (timeline, calendar, resume) or HTML path
  --port <n>                Port to listen on (default: 3000; 0 for ephemeral)
  --host <addr>             Bind address (default: 127.0.0.1)
  --theme <light|dark>      Color theme (default: light)
  --title <str>             Document title override
  --favicon <url>           Favicon URL override
  --open                    Open the served URL in the default browser
  --sort <none|asc|desc>    Sort events (default: none)
  --tag <name>              Filter by tag (repeatable)
  --untagged                Include untagged events when filtering by tags
  -q, --quiet               Suppress informational output
  -h, --help                Show help
`,
  convert: `Usage: mw convert <file|-> [options]

Convert between Markwhen (.mw) and iCalendar (.ics).

Options:
  --from <ics|mw>           Source format (inferred from file extension when possible)
  --to <mw|ics>             Target format (inferred from source format or extension)
  -o, --out <path>          Write output to file instead of stdout
  -q, --quiet               Suppress informational output
  -h, --help                Show help
`,
  check: `Usage: mw check <file|-> [options]

Validate a Markwhen document and report diagnostics.

Options:
  --json                    Output diagnostics as JSON
  -q, --quiet               Suppress success message
  -h, --help                Show help
`,
  open: `Usage: mw open [path...] [options]

Open file(s) in the backing desktop application (or focus the app if no paths given).

Options:
  -q, --quiet               Suppress informational output
  -h, --help                Show help
`,
};

function readPackageVersion(cliDir: string): string {
  const candidates = [
    path.resolve(cliDir, "../package.json"),
    path.resolve(cliDir, "../../package.json"),
  ];
  for (const candidate of candidates) {
    try {
      if (existsSync(candidate)) {
        const pkg = JSON.parse(readFileSync(candidate, "utf8")) as {
          version?: unknown;
        };
        if (typeof pkg.version === "string" && pkg.version.length > 0) {
          return pkg.version;
        }
      }
    } catch {
      // Try next candidate
    }
  }
  return "0.0.0";
}

function resolveVersion(cliDir: string, override?: string): string {
  if (override) return override;
  if (typeof __MW_CLI_VERSION__ === "string" && __MW_CLI_VERSION__.length > 0) {
    return __MW_CLI_VERSION__;
  }
  return readPackageVersion(cliDir);
}

async function defaultReadStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function parseSubcommandArgs<T extends NonNullable<ParseArgsConfig["options"]>>(
  command: string,
  args: string[],
  options: T,
) {
  try {
    return parseArgs({
      args,
      options,
      allowPositionals: true,
      strict: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new UsageError(message, COMMAND_HELP[command]);
  }
}

function parseSortOption(value: unknown, usage: string): CliSort | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !VALID_SORTS.has(value)) {
    throw new UsageError(
      `Invalid --sort value "${String(value)}". Expected one of: none, asc, desc.`,
      usage,
    );
  }
  return value as CliSort;
}

function parseThemeOption(value: unknown, usage: string): ThemeMode {
  if (value === undefined) return "light";
  if (typeof value !== "string" || !VALID_THEMES.has(value)) {
    throw new UsageError(
      `Invalid --theme value "${String(value)}". Expected one of: light, dark.`,
      usage,
    );
  }
  return value as ThemeMode;
}

function parsePortOption(value: unknown, usage: string): number {
  if (value === undefined) return 3000;
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) {
    throw new UsageError(
      `Invalid --port value "${String(value)}". Expected an integer between 0 and 65535.`,
      usage,
    );
  }
  const port = Number.parseInt(value.trim(), 10);
  if (!Number.isSafeInteger(port) || port < 0 || port > 65535) {
    throw new UsageError(
      `Invalid --port value "${value}". Expected an integer between 0 and 65535.`,
      usage,
    );
  }
  return port;
}

async function readInputText(
  fileArg: string,
  cwd: string,
  readStdin: () => Promise<string>,
): Promise<string> {
  if (fileArg === "-") {
    return readStdin();
  }
  const resolved = path.resolve(cwd, fileArg);
  try {
    return readFileSync(resolved, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") {
      throw new RuntimeError(`File not found: ${resolved}`);
    }
    throw new RuntimeError(
      `Unable to read file ${resolved}: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

function writeDataOutput(
  content: string,
  outPath: string | undefined,
  cwd: string,
  stdout: (chunk: string) => void,
): void {
  if (outPath !== undefined) {
    const resolved = path.resolve(cwd, outPath);
    mkdirSync(path.dirname(resolved), { recursive: true });
    writeFileSync(resolved, content, "utf8");
  } else {
    stdout(content);
  }
}

function ensureTrailingNewline(text: string): string {
  return text.endsWith("\n") ? text : `${text}\n`;
}

function inferConvertDirection(
  fileArg: string,
  explicitFrom: string | undefined,
  explicitTo: string | undefined,
  usage: string,
): { from: "ics" | "mw"; to: "ics" | "mw" } {
  const normFrom = explicitFrom?.toLowerCase();
  const normTo = explicitTo?.toLowerCase();

  if (normFrom !== undefined && !VALID_CONVERT_FORMATS.has(normFrom)) {
    throw new UsageError(
      `Invalid --from format "${explicitFrom}". Expected "ics" or "mw".`,
      usage,
    );
  }
  if (normTo !== undefined && !VALID_CONVERT_FORMATS.has(normTo)) {
    throw new UsageError(
      `Invalid --to format "${explicitTo}". Expected "ics" or "mw".`,
      usage,
    );
  }

  let from = normFrom as "ics" | "mw" | undefined;
  let to = normTo as "ics" | "mw" | undefined;

  if (!from && !to && fileArg !== "-") {
    const ext = path.extname(fileArg).toLowerCase();
    if (ICAL_EXTENSIONS.has(ext)) {
      from = "ics";
      to = "mw";
    } else if (ext === ".mw") {
      from = "mw";
      to = "ics";
    }
  }

  if (from && !to) {
    to = from === "ics" ? "mw" : "ics";
  } else if (!from && to) {
    from = to === "ics" ? "mw" : "ics";
  }

  if (!from || !to) {
    throw new UsageError(
      `Cannot infer conversion format${fileArg === "-" ? " for stdin" : ` for "${fileArg}"`}. Specify --from <ics|mw> and --to <mw|ics>.`,
      usage,
    );
  }

  if (from === to) {
    throw new UsageError(
      `Source and target formats cannot both be "${from}".`,
      usage,
    );
  }

  return { from, to };
}

export async function runCli(
  argv: string[],
  io: CliIO = {},
): Promise<number> {
  const stdout = io.stdout ?? ((chunk: string) => process.stdout.write(chunk));
  const stderr = io.stderr ?? ((chunk: string) => process.stderr.write(chunk));
  const readStdin = io.readStdin ?? defaultReadStdin;
  const cwd = io.cwd ?? process.cwd();
  const env = io.env ?? process.env;
  const platform = io.platform ?? process.platform;
  const cliDir = io.cliDir ?? getDefaultCliDir();
  const appName = env.MW_APP_NAME?.trim() || "Ante Meridiem";

  // Extract leading global options before the subcommand.
  let globalQuiet = false;
  let index = 0;
  while (index < argv.length) {
    const token = argv[index];
    if (token === "-h" || token === "--help") {
      stdout(MAIN_HELP);
      return EXIT_OK;
    }
    if (token === "-v" || token === "--version") {
      stdout(`mw ${resolveVersion(cliDir, io.version)} (${appName})\n`);
      return EXIT_OK;
    }
    if (token === "-q" || token === "--quiet") {
      globalQuiet = true;
      index++;
      continue;
    }
    if (token.startsWith("-")) {
      stderr(`Unknown option: ${token}\n\n${MAIN_HELP}`);
      return EXIT_USAGE;
    }
    break;
  }

  if (index >= argv.length) {
    stderr(`Missing command.\n\n${MAIN_HELP}`);
    return EXIT_USAGE;
  }

  const command = argv[index];
  const rest = argv.slice(index + 1);

  if (command === "help") {
    const target = rest[0];
    if (!target) {
      stdout(MAIN_HELP);
      return EXIT_OK;
    }
    const helpText = COMMAND_HELP[target];
    if (!helpText) {
      stderr(`Unknown command: ${target}\n\n${MAIN_HELP}`);
      return EXIT_USAGE;
    }
    stdout(helpText);
    return EXIT_OK;
  }

  try {
    switch (command) {
      case "parse": {
        const usage = COMMAND_HELP.parse;
        const { values, positionals } = parseSubcommandArgs("parse", rest, {
          out: { type: "string", short: "o" },
          pretty: { type: "boolean" },
          transformed: { type: "boolean" },
          sort: { type: "string" },
          tag: { type: "string", multiple: true },
          untagged: { type: "boolean" },
          quiet: { type: "boolean", short: "q" },
          help: { type: "boolean", short: "h" },
        });
        if (values.help) {
          stdout(usage);
          return EXIT_OK;
        }
        if (positionals.length !== 1) {
          throw new UsageError(
            positionals.length === 0
              ? "Missing required input <file|->."
              : `Unexpected positional arguments: ${positionals.slice(1).join(" ")}`,
            usage,
          );
        }
        const sort = parseSortOption(values.sort, usage);
        const rawText = await readInputText(positionals[0], cwd, readStdin);
        const json = exportJson(rawText, {
          sort,
          tags: values.tag as string[] | undefined,
          includeUntagged: Boolean(values.untagged),
          pretty: Boolean(values.pretty),
          transformed: Boolean(values.transformed),
        });
        writeDataOutput(
          ensureTrailingNewline(json),
          values.out as string | undefined,
          cwd,
          stdout,
        );
        return EXIT_OK;
      }

      case "render": {
        const usage = COMMAND_HELP.render;
        const { values, positionals } = parseSubcommandArgs("render", rest, {
          view: { type: "string" },
          format: { type: "string" },
          out: { type: "string", short: "o" },
          theme: { type: "string" },
          title: { type: "string" },
          favicon: { type: "string" },
          sort: { type: "string" },
          tag: { type: "string", multiple: true },
          untagged: { type: "boolean" },
          quiet: { type: "boolean", short: "q" },
          help: { type: "boolean", short: "h" },
        });
        if (values.help) {
          stdout(usage);
          return EXIT_OK;
        }
        if (positionals.length !== 1) {
          throw new UsageError(
            positionals.length === 0
              ? "Missing required input <file|->."
              : `Unexpected positional arguments: ${positionals.slice(1).join(" ")}`,
            usage,
          );
        }

        const format = ((values.format as string | undefined) ?? "html").toLowerCase();
        if (!VALID_RENDER_FORMATS.has(format)) {
          throw new UsageError(
            `Unsupported format "${values.format}". Supported formats are: html, json, ics.`,
            usage,
          );
        }
        const theme = parseThemeOption(values.theme, usage);
        const sort = parseSortOption(values.sort, usage);
        const tags = values.tag as string[] | undefined;
        const includeUntagged = Boolean(values.untagged);
        const fileArg = positionals[0];
        const rawText = await readInputText(fileArg, cwd, readStdin);

        let output: string;
        if (format === "json") {
          output = ensureTrailingNewline(
            exportJson(rawText, {
              sort,
              tags,
              includeUntagged,
              isDark: theme === "dark",
              pretty: true,
            }),
          );
        } else if (format === "ics") {
          const fallbackName =
            fileArg !== "-"
              ? path.basename(fileArg, path.extname(fileArg))
              : undefined;
          output = exportIcal(rawText, {
            name: (values.title as string | undefined) ?? fallbackName,
          });
        } else {
          const { parsed, markwhenState, appState } = buildViewStates(rawText, {
            sort,
            tags,
            includeUntagged,
            isDark: theme === "dark",
          });
          const resolvedView = resolveViewTemplate({
            view: values.view as string | undefined,
            parsed,
            cwd,
            cliDir,
            viewsDir: io.viewsDir,
            env,
          });
          output = renderSelfContainedHtml(
            resolvedView.templateHtml,
            { markwhenState, appState },
            {
              title: values.title as string | undefined,
              favicon: values.favicon as string | undefined,
            },
          );
        }

        writeDataOutput(output, values.out as string | undefined, cwd, stdout);
        return EXIT_OK;
      }

      case "serve": {
        const usage = COMMAND_HELP.serve;
        const { values, positionals } = parseSubcommandArgs("serve", rest, {
          view: { type: "string" },
          port: { type: "string" },
          host: { type: "string" },
          theme: { type: "string" },
          title: { type: "string" },
          favicon: { type: "string" },
          open: { type: "boolean" },
          sort: { type: "string" },
          tag: { type: "string", multiple: true },
          untagged: { type: "boolean" },
          quiet: { type: "boolean", short: "q" },
          help: { type: "boolean", short: "h" },
        });
        if (values.help) {
          stdout(usage);
          return EXIT_OK;
        }
        if (positionals.length !== 1) {
          throw new UsageError(
            positionals.length === 0
              ? "Missing required input <file>."
              : `Unexpected positional arguments: ${positionals.slice(1).join(" ")}`,
            usage,
          );
        }

        const fileArg = positionals[0];
        if (fileArg === "-") {
          throw new UsageError(
            'mw serve requires a file path on disk (stdin "-" is not supported).',
            usage,
          );
        }

        const resolvedFile = path.resolve(cwd, fileArg);
        if (!existsSync(resolvedFile)) {
          throw new RuntimeError(`File not found: ${resolvedFile}`);
        }

        const port = parsePortOption(values.port, usage);
        const host = (values.host as string | undefined) ?? "127.0.0.1";
        const theme = parseThemeOption(values.theme, usage);
        const sort = parseSortOption(values.sort, usage);
        const quiet = globalQuiet || Boolean(values.quiet);

        const handle = await startServeServer({
          filePath: resolvedFile,
          view: values.view as string | undefined,
          port,
          host,
          theme,
          title: values.title as string | undefined,
          favicon: values.favicon as string | undefined,
          sort,
          tags: values.tag as string[] | undefined,
          includeUntagged: Boolean(values.untagged),
          cwd,
          cliDir,
          viewsDir: io.viewsDir,
          env,
          onLog: quiet ? undefined : (msg) => stderr(`${msg}\n`),
          onError: (msg) => stderr(`${msg}\n`),
        });

        if (!quiet) {
          stderr(`Serving ${fileArg} (${handle.viewName}) at ${handle.url}\n`);
        }

        if (values.open) {
          const openFn =
            io.openBrowser ?? ((url: string) => openUrlInBrowser(url, platform));
          await openFn(handle.url);
        }

        if (io.onServerReady) {
          await io.onServerReady(handle);
        }

        // Wait for shutdown signal (SIGINT / SIGTERM / AbortSignal).
        await new Promise<void>((resolve) => {
          if (io.signal?.aborted) {
            resolve();
            return;
          }

          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            process.off("SIGINT", finish);
            process.off("SIGTERM", finish);
            io.signal?.removeEventListener("abort", finish);
            resolve();
          };

          process.on("SIGINT", finish);
          process.on("SIGTERM", finish);
          io.signal?.addEventListener("abort", finish, { once: true });
        });

        await handle.close();
        return EXIT_OK;
      }

      case "convert": {
        const usage = COMMAND_HELP.convert;
        const { values, positionals } = parseSubcommandArgs("convert", rest, {
          from: { type: "string" },
          to: { type: "string" },
          out: { type: "string", short: "o" },
          quiet: { type: "boolean", short: "q" },
          help: { type: "boolean", short: "h" },
        });
        if (values.help) {
          stdout(usage);
          return EXIT_OK;
        }
        if (positionals.length !== 1) {
          throw new UsageError(
            positionals.length === 0
              ? "Missing required input <file|->."
              : `Unexpected positional arguments: ${positionals.slice(1).join(" ")}`,
            usage,
          );
        }

        const fileArg = positionals[0];
        const { from, to } = inferConvertDirection(
          fileArg,
          values.from as string | undefined,
          values.to as string | undefined,
          usage,
        );
        const rawText = await readInputText(fileArg, cwd, readStdin);

        let output: string;
        if (from === "ics" && to === "mw") {
          output = importIcal(rawText);
        } else {
          const fallbackName =
            fileArg !== "-"
              ? path.basename(fileArg, path.extname(fileArg))
              : undefined;
          output = exportIcal(rawText, { name: fallbackName });
        }

        writeDataOutput(output, values.out as string | undefined, cwd, stdout);
        return EXIT_OK;
      }

      case "check": {
        const usage = COMMAND_HELP.check;
        const { values, positionals } = parseSubcommandArgs("check", rest, {
          json: { type: "boolean" },
          quiet: { type: "boolean", short: "q" },
          help: { type: "boolean", short: "h" },
        });
        if (values.help) {
          stdout(usage);
          return EXIT_OK;
        }
        if (positionals.length !== 1) {
          throw new UsageError(
            positionals.length === 0
              ? "Missing required input <file|->."
              : `Unexpected positional arguments: ${positionals.slice(1).join(" ")}`,
            usage,
          );
        }

        const fileArg = positionals[0];
        const quiet = globalQuiet || Boolean(values.quiet);
        const rawText = await readInputText(fileArg, cwd, readStdin);
        const result = checkDocument(rawText);

        if (values.json) {
          stdout(
            `${JSON.stringify(
              {
                file: fileArg,
                ok: result.ok,
                eventCount: result.eventCount,
                diagnostics: result.diagnostics,
              },
              null,
              2,
            )}\n`,
          );
        } else if (!result.ok) {
          for (const diag of result.diagnostics) {
            const line = diag.line ?? 1;
            stdout(`${fileArg}:${line}: ${diag.message}\n`);
          }
        } else if (!quiet) {
          const noun = result.eventCount === 1 ? "event" : "events";
          stdout(`OK: ${fileArg} (${result.eventCount} ${noun})\n`);
        }

        return result.ok ? EXIT_OK : EXIT_ERROR;
      }

      case "open": {
        const usage = COMMAND_HELP.open;
        const { values, positionals } = parseSubcommandArgs("open", rest, {
          quiet: { type: "boolean", short: "q" },
          help: { type: "boolean", short: "h" },
        });
        if (values.help) {
          stdout(usage);
          return EXIT_OK;
        }

        const resolvedPaths = positionals.map((p) => path.resolve(cwd, p));
        for (const resolved of resolvedPaths) {
          if (!existsSync(resolved)) {
            throw new RuntimeError(`File not found: ${resolved}`);
          }
        }

        const appPath = discoverDesktopApp({
          cliDir,
          env,
          platform,
          appName,
        });
        if (!appPath) {
          throw new RuntimeError(
            `Could not locate the ${appName} desktop application. Set MW_APP_PATH to the application path.`,
          );
        }

        const launcher = io.launchApp ?? launchDesktopApp;
        await launcher(appPath, resolvedPaths, { platform });
        return EXIT_OK;
      }

      default: {
        stderr(`Unknown command: ${command}\n\n${MAIN_HELP}`);
        return EXIT_USAGE;
      }
    }
  } catch (err) {
    if (err instanceof UsageError) {
      stderr(`Error: ${err.message}\n`);
      if (err.usage) {
        stderr(`\n${err.usage}`);
      }
      return EXIT_USAGE;
    }
    if (err instanceof ViewUsageError) {
      stderr(`Error: ${err.message}\n`);
      return EXIT_USAGE;
    }
    if (err instanceof ViewNotFoundError || err instanceof RuntimeError) {
      stderr(`Error: ${err.message}\n`);
      return EXIT_ERROR;
    }
    const message = err instanceof Error ? err.message : String(err);
    stderr(`Error: ${message}\n`);
    return EXIT_ERROR;
  }
}
