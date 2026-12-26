import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ParseResult } from "@markwhen/parser";
import {
  BUNDLED_VIEW_IDS,
  resolvePreferredView,
  type BundledViewId,
} from "../src/core/index";

export class ViewUsageError extends Error {
  readonly code = "VIEW_USAGE_ERROR";
  constructor(message: string) {
    super(message);
    this.name = "ViewUsageError";
  }
}

export class ViewNotFoundError extends Error {
  readonly code = "VIEW_NOT_FOUND";
  constructor(message: string) {
    super(message);
    this.name = "ViewNotFoundError";
  }
}

export interface ResolveViewOptions {
  view?: string;
  parsed: ParseResult;
  cwd?: string;
  cliDir?: string;
  viewsDir?: string;
  env?: NodeJS.ProcessEnv;
}

export interface ResolvedViewTemplate {
  viewName: string;
  templateHtml: string;
  sourcePath: string;
  isBundled: boolean;
}

export function isBundledViewId(value: string): value is BundledViewId {
  return (BUNDLED_VIEW_IDS as readonly string[]).includes(value);
}

export function getDefaultCliDir(): string {
  return path.dirname(fileURLToPath(import.meta.url));
}

function isRegularFile(filePath: string): boolean {
  try {
    return statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function looksLikeFilePath(value: string): boolean {
  return (
    value.includes("/") ||
    value.includes("\\") ||
    /\.html?$/i.test(value)
  );
}

/**
 * Candidate paths searched in priority order for a bundled view's index.html.
 */
export function getBundledViewCandidatePaths(
  viewId: BundledViewId,
  options: { cliDir?: string; viewsDir?: string; env?: NodeJS.ProcessEnv } = {},
): string[] {
  const cliDir = options.cliDir ?? getDefaultCliDir();
  const env = options.env ?? process.env;
  const candidates: string[] = [];

  const explicitDir = options.viewsDir ?? env.MW_VIEWS_DIR;
  if (explicitDir && explicitDir.trim().length > 0) {
    candidates.push(path.resolve(explicitDir, viewId, "index.html"));
    candidates.push(path.resolve(explicitDir, `${viewId}.html`));
  }

  // Packaged layout: Contents/Resources/cli/views/<id>/index.html
  candidates.push(path.resolve(cliDir, "views", viewId, "index.html"));
  // Sibling _bundled-views directory
  candidates.push(path.resolve(cliDir, "../_bundled-views", viewId, "index.html"));
  // Dev checkout layout (running from cli/ or dist-cli/)
  candidates.push(
    path.resolve(cliDir, "../.local-assets/_bundled-views", viewId, "index.html"),
  );
  // Nested build output layout (e.g. .vite/build/cli/)
  candidates.push(
    path.resolve(cliDir, "../../.local-assets/_bundled-views", viewId, "index.html"),
  );

  return candidates;
}

export function locateBundledViewPath(
  viewId: BundledViewId,
  options: { cliDir?: string; viewsDir?: string; env?: NodeJS.ProcessEnv } = {},
): string | null {
  for (const candidate of getBundledViewCandidatePaths(viewId, options)) {
    if (isRegularFile(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function resolveViewTemplate(
  options: ResolveViewOptions,
): ResolvedViewTemplate {
  const cwd = options.cwd ?? process.cwd();
  const requested = options.view?.trim();

  if (requested) {
    const resolvedAsFile = path.resolve(cwd, requested);
    const fileExists = existsSync(resolvedAsFile) && isRegularFile(resolvedAsFile);

    if (fileExists || looksLikeFilePath(requested)) {
      if (!fileExists) {
        throw new ViewNotFoundError(
          `Custom view template not found: ${resolvedAsFile}`,
        );
      }
      return {
        viewName: path.basename(resolvedAsFile),
        templateHtml: readFileSync(resolvedAsFile, "utf8"),
        sourcePath: resolvedAsFile,
        isBundled: false,
      };
    }

    if (!isBundledViewId(requested)) {
      throw new ViewUsageError(
        `Unknown view "${requested}". Expected one of: ${BUNDLED_VIEW_IDS.join(", ")}, or a path to an HTML file.`,
      );
    }

    const found = locateBundledViewPath(requested, {
      cliDir: options.cliDir,
      viewsDir: options.viewsDir,
      env: options.env,
    });
    if (!found) {
      const searched = getBundledViewCandidatePaths(requested, {
        cliDir: options.cliDir,
        viewsDir: options.viewsDir,
        env: options.env,
      });
      throw new ViewNotFoundError(
        `Bundled view "${requested}" could not be found. Set MW_VIEWS_DIR or run "npm run bundle:views:local". Searched:\n  - ${searched.join("\n  - ")}`,
      );
    }

    return {
      viewName: requested,
      templateHtml: readFileSync(found, "utf8"),
      sourcePath: found,
      isBundled: true,
    };
  }

  const preferred = resolvePreferredView(options.parsed, "timeline");
  const found = locateBundledViewPath(preferred, {
    cliDir: options.cliDir,
    viewsDir: options.viewsDir,
    env: options.env,
  });
  if (!found) {
    const searched = getBundledViewCandidatePaths(preferred, {
      cliDir: options.cliDir,
      viewsDir: options.viewsDir,
      env: options.env,
    });
    throw new ViewNotFoundError(
      `Bundled view "${preferred}" could not be found. Set MW_VIEWS_DIR or run "npm run bundle:views:local". Searched:\n  - ${searched.join("\n  - ")}`,
    );
  }

  return {
    viewName: preferred,
    templateHtml: readFileSync(found, "utf8"),
    sourcePath: found,
    isBundled: true,
  };
}
