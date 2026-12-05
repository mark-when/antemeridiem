import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const editorRoot = fileURLToPath(new URL("../../../editor/", import.meta.url));
const mimeTypes = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
};

createServer(async (request, response) => {
  const pathname = decodeURIComponent(
    new URL(request.url, "http://localhost").pathname,
  );
  const root = path.join(
    editorRoot,
    pathname.startsWith("/fonts/") ? "ios-assets" : "dist-ios",
  );
  const filename = path.resolve(
    root,
    `.${pathname === "/" ? "/index.html" : pathname}`,
  );
  if (!filename.startsWith(`${root}${path.sep}`)) {
    response.writeHead(403).end();
    return;
  }
  try {
    const content = await readFile(filename);
    response.writeHead(200, {
      "Content-Type":
        mimeTypes[path.extname(filename)] || "application/octet-stream",
    });
    response.end(content);
  } catch {
    response.writeHead(404).end();
  }
}).listen(Number(process.env.PLAYWRIGHT_EDITOR_PORT || 18791), "127.0.0.1");
