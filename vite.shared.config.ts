import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";

import { type Plugin, type HtmlTagDescriptor } from "vite";
import type { ProductBuildManifest } from "./products/productBuildManifest";
import vue from "@vitejs/plugin-vue";
import * as vueCompiler from "vue/compiler-sfc";
import { transformLazyShow } from "v-lazy-show";
import vueDevTools from "vite-plugin-vue-devtools";
import { VitePWA } from "vite-plugin-pwa";
import ui from "@nuxt/ui/vite";

const isDevelopment = process.env.NODE_ENV === "development";
const devAppOrigin = process.env.WEB_ORIGIN ?? "http://localhost:8788";
const prodAppOrigin =
  process.env.WEB_PROD_ORIGIN ?? "https://meridiem.markwhen.com";
const devServerPort = Number(process.env.WEB_DEV_PORT || 5173);
const withTrailingSlash = (url: string) =>
  url.endsWith("/") ? url : `${url}/`;
const bundledViewsPrefix = "/_bundled-views/";
const applicationRoot = fileURLToPath(new URL(".", import.meta.url));

// Check actual emitted modules, not just known strings in minified output.
const localCloudBoundaryPlugin = (webRoot: string): Plugin => ({
  name: "assert-local-cloud-boundary",
  transformIndexHtml(html) {
    return html.replace(
      /<script\b[^>]*\bdata-meridiem-hosted\b[^>]*>[\s\S]*?<\/script>/g,
      "",
    );
  },
  generateBundle(_options, bundle) {
    const cloudDirectory =
      path
        .resolve(webRoot, "products/connected/src/CloudDocuments")
        .replaceAll("\\", "/") + "/";
    for (const output of Object.values(bundle)) {
      if (output.type !== "chunk") continue;
      for (const [id, module] of Object.entries(output.modules)) {
        const normalizedId = id.replaceAll("\\", "/");
        if (
          normalizedId.startsWith(cloudDirectory) &&
          module.renderedLength > 0
        ) {
          this.error(`Local build contains Cloud Documents module: ${id}`);
        }
        if (
          module.renderedLength > 0 &&
          (normalizedId.includes("/products/connected/") ||
            normalizedId.includes("/packages/private/") ||
            /\/node_modules\/(?:@firebase|firebase)\//.test(normalizedId))
        ) {
          this.error(`Local build contains hosted service module: ${id}`);
        }
      }
    }
  },
});

const productEntrypointPlugin = (
  product: ProductBuildManifest,
  webRoot: string,
): Plugin => ({
  name: "meridiem-product-entrypoint",
  applyToEnvironment: (environment) => environment.name === "client",
  transformIndexHtml: {
    order: "pre",
    handler(html) {
      return {
        html: html.replace('src="/src/main.ts"', `src="/${product.entry}"`),
        tags: product.startupScripts.map(
          ({ placement, ...attrs }): HtmlTagDescriptor => ({
            tag: "script",
            attrs,
            injectTo: placement === "body" ? "body" : "head",
          }),
        ),
      };
    },
  },
  generateBundle(_options, bundle) {
    const entry = path.join(webRoot, product.entry).replaceAll("\\", "/");
    const hasProductEntry = Object.values(bundle).some(
      (output) =>
        output.type === "chunk" &&
        Object.entries(output.modules).some(
          ([id, module]) =>
            id.replaceAll("\\", "/") === entry && module.renderedLength > 0,
        ),
    );
    if (!hasProductEntry)
      this.error(`Missing ${product.id} product entrypoint: ${entry}`);
  },
});

const contentTypes: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html",
  ".ico": "image/x-icon",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

const serveBundledViewsPlugin = (publicDir: string): Plugin => ({
  name: "serve-bundled-views",
  apply: "serve",
  enforce: "pre",
  configureServer(server) {
    const bundledViewsRoot = path.join(publicDir, "_bundled-views");

    server.middlewares.use((req, res, next) => {
      if (!req.url || !req.url.startsWith(bundledViewsPrefix)) {
        next();
        return;
      }

      if (req.method !== "GET" && req.method !== "HEAD") {
        next();
        return;
      }

      const url = new URL(req.url, "http://localhost");
      const requestedPath = decodeURIComponent(
        url.pathname.slice(bundledViewsPrefix.length),
      );
      const filePath = path.resolve(bundledViewsRoot, requestedPath);

      if (
        filePath !== bundledViewsRoot &&
        !filePath.startsWith(`${bundledViewsRoot}${path.sep}`)
      ) {
        res.statusCode = 403;
        res.end("Forbidden");
        return;
      }

      fs.stat(filePath, (statErr, stat) => {
        if (statErr || !stat.isFile()) {
          next();
          return;
        }

        res.setHeader(
          "Content-Type",
          contentTypes[path.extname(filePath)] ?? "application/octet-stream",
        );
        res.setHeader("Cache-Control", "no-cache");

        if (req.method === "HEAD") {
          res.end();
          return;
        }

        fs.createReadStream(filePath).pipe(res);
      });
    });
  },
});

const pwaPlugin = (hosted: boolean) =>
  VitePWA({
    workbox: {
      globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
      globIgnores: ["/api/*"],
      maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      navigateFallbackDenylist: [
        // Workbox matches pathname + search; allow query strings after path boundaries.
        /^\/(api|oauth|_stripe|_mcp|\.well-known|docs|blog)([/?]|$)/,
        /^[^?]*\.(raw|json|ical|ics)(\?|$)/,
      ],
      navigateFallback: "index.html",
    },
    includeAssets: [
      "favicon.ico",
      "logo.svg",
      "favicon.svg",
      "pwa-192x192.png",
      "pwa-512x512.png",
      "_fonts/*.woff2",
      "maskable_icon.png",
      "public/**/*",
    ],
    manifest: {
      name: hosted ? "Meridiem" : "Ante Meridiem",
      short_name: hosted ? "Meridiem" : "Ante Meridiem",
      start_url: hosted
        ? withTrailingSlash(isDevelopment ? devAppOrigin : prodAppOrigin)
        : "./",
      id: hosted ? (isDevelopment ? devAppOrigin : prodAppOrigin) : "/",
      description: "Create, view, and share markwhen documents and timelines.",
      scope: "/",
      display: "standalone",
      theme_color: "#e4e4e7",
      background_color: "#e4e4e7",
      icons: [
        {
          src: "maskable_icon.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
        {
          src: "pwa-512x512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "pwa-192x192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
      ],
      launch_handler: {
        client_mode: ["navigate-existing"],
      },
    },
    devOptions: {
      enabled: isDevelopment,
    },
  }).map((plugin): Plugin => ({
    ...plugin,
    // The Cloudflare build also has a server environment; only the browser is a PWA.
    applyToEnvironment: (environment) => environment.name === "client",
  }));

// https://vitejs.dev/config/
export const createProductViteConfig = (
  product: ProductBuildManifest,
  options: { root?: string } = {},
) => {
  const webRoot = options.root ?? applicationRoot;
  const cloudDocumentsEnabled = product.hostedServices;
  const publicDir = path.join(
    webRoot,
    cloudDocumentsEnabled ? "public" : ".local-assets",
  );

  return {
    root: webRoot,
    envDir: webRoot,
    publicDir,
    build: { outDir: path.join(webRoot, "dist", product.id) },
    test: {
      environment: "jsdom",
      include: [
        "src/**/*.{test,spec}.ts",
        ...(cloudDocumentsEnabled
          ? ["products/connected/src/**/*.{test,spec}.ts"]
          : []),
      ],
      exclude: ["tests/**", "node_modules/**", "dist/**"],
    },
    plugins: [
      productEntrypointPlugin(product, webRoot),
      ...(!cloudDocumentsEnabled
        ? [
            {
              name: "assert-local-assets",
              apply: "build" as const,
              buildStart() {
                const manifest = path.join(
                  publicDir,
                  "_bundled-views/manifest.json",
                );
                if (!fs.existsSync(manifest))
                  throw new Error(
                    "Local assets are missing. Run npm run prepare:assets:local first.",
                  );
                const { views } = JSON.parse(fs.readFileSync(manifest, "utf8"));
                const expected =
                  product.bundledVisualizations?.map(
                    ({ id }) => `_bundled-views/${id}/index.html`,
                  ) ?? [];
                if (
                  JSON.stringify(
                    views?.map((view: { path: string }) => view.path),
                  ) !== JSON.stringify(expected) ||
                  expected.some(
                    (file) => !fs.existsSync(path.join(publicDir, file)),
                  )
                ) {
                  throw new Error(
                    "Local view assets do not match the local product catalog. Run npm run prepare:assets:local.",
                  );
                }
              },
            },
          ]
        : []),
      ...(!cloudDocumentsEnabled ? [localCloudBoundaryPlugin(webRoot)] : []),
      vue({
        // Custom template transforms and the compiler must share helper symbols
        // when a connected consumer has its own node_modules tree.
        compiler: vueCompiler,
        template: {
          compilerOptions: {
            isCustomElement: (tag) => tag.startsWith("svg:style"),
            nodeTransforms: [transformLazyShow],
          },
        },
      }),
      ui({
        colorMode: false,
        ui: {
          colors: { neutral: "zinc" },
          tree: {
            variants: {
              selected: {
                true: {
                  link: "dark:before:bg-elevated before:bg-zinc-200/75",
                },
              },
            },
            compoundVariants: [
              {
                selected: false,
                disabled: false,
                class: {
                  link: [
                    "hover:text-current dark:hover:before:bg-elevated hover:before:bg-zinc-200/75",
                  ],
                },
              },
            ],
          },
          commandPalette: {
            slots: {
              input: "[&>input]:h-10",
            },
          },
        },
      }),
      vueDevTools(),
      serveBundledViewsPlugin(publicDir),
      pwaPlugin(cloudDocumentsEnabled),
      // {
      //   name: "headers",
      //   apply: "serve",
      //   configureServer(server) {
      //     server.middlewares.use((req, res, next) => {
      //       res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
      //       res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
      //       next();
      //     });
      //   },
      // },
    ],
    worker: {
      // Workers have a separate build pipeline, including inline workers.
      // Vite requires a fresh plugin instance for each worker build.
      plugins: () =>
        cloudDocumentsEnabled ? [] : [localCloudBoundaryPlugin(webRoot)],
    },
    resolve: {
      dedupe: [
        "vue",
        "pinia",
        "vue-router",
        "@codemirror/lang-markdown",
        "@codemirror/state",
        "@codemirror/view",
        "@markwhen/parser",
      ],
      alias: [
        {
          find: "@",
          replacement: path.join(applicationRoot, "src"),
        },
      ],
    },
    server: {
      host: "0.0.0.0",
      port: devServerPort,
      strictPort: true,
      allowedHosts: ["rob.local"],
    },
    optimizeDeps: {
      include: ["fast-deep-equal"],
    },
  };
};
