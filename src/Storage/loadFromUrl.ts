import type { Loader } from "@/Pages/src/Page";
import { cloudLoader } from "@/Pages/src/cloudLoader";
import {
  DraftStorage,
  inferFileType,
  type FileType,
  type StorageType,
} from "./Storager";

export const loadFromUrl = (
  urlOrUrlLike: string
): { name: string; type: StorageType; loader: Loader; fileType?: FileType } => {
  const path = getPath(urlOrUrlLike);
  if (path?.mwPath) {
    return {
      name: path.mwPath,
      type: "collab",
      loader: cloudLoader(path.mwPath),
      fileType: "markwhen",
    };
  }
  const name = `[Local copy] ${path?.url.toString()}`;
  const loader: Loader = async () => {
    if (!path) {
      return { error: { status: 400, message: "Path not defined" } };
    }
    const response = await fetch(path.url.toString());
    if (response.status < 200 || response.status >= 300) {
      return { error: { status: response.status, message: "Can't load site" } };
    }
    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("text/")) {
      return { error: { status: 400, message: "Content type is not text" } };
    }
    const text = await response.text();
    const fileType = inferFileType(name, contentType);
    return {
      ok: new DraftStorage({
        name,
        startingText: text,
        lastUsedKey: undefined,
        fileType,
      }),
    };
  };
  return { name, type: "draft", loader };
};

const getPath = (
  url: string
):
  | {
      url: URL;
      mwPath?: string;
    }
  | undefined => {
  const trimmed = (p: string) => p.trim().replace(/\.mw$/, "");
  const fromPathWithSlash = (pathWithSlash: string) => {
    try {
      const u = new URL(`https://app.markwhen.com${pathWithSlash}`);
      return {
        url: u,
        mwPath: u.pathname,
      };
    } catch {
      return undefined;
    }
  };
  if (url.includes("://")) {
    // Assume is already well-formatted
    if (
      url.includes("://markwhen.com") ||
      url.includes("://www.markwhen.com") ||
      url.includes("://app.markwhen.com")
    ) {
      return fromPathWithSlash(trimmed(url));
    } else {
      try {
        const u = new URL(url.trim());
        return {
          url: u,
        };
      } catch {
        return undefined;
      }
    }
  } else if (url.startsWith("/")) {
    // Refers to another markwhen page
    return fromPathWithSlash(trimmed(url));
  } else if (url.startsWith("@")) {
    // Replace the @ with a /
    return fromPathWithSlash(`/${trimmed(url.substring(1))}`);
  } else if (url.endsWith(".mw")) {
    if (url.indexOf(".") === url.indexOf(".mw")) {
      // Assume is markwhen page
      return fromPathWithSlash(`/${trimmed(url)}`);
    } else {
      // is another site hosting a .mw file
      try {
        const u = new URL(`http://${url}`);
        return {
          url: u,
        };
      } catch {
        return undefined;
      }
    }
  } else if (url.includes(".")) {
    if (url.includes("markwhen.com")) {
      try {
        const u = new URL(
          `https://app.markwhen.com${url.substring(
            url.indexOf("markwhen.com") + "markwhen.com".length
          )}`
        );
        return {
          url: u,
          mwPath: u.pathname,
        };
      } catch {
        return undefined;
      }
    }
    try {
      const u = new URL(`http://${url}`);
      return {
        url: u,
      };
    } catch {
      return undefined;
    }
  } else {
    return fromPathWithSlash(`/${url}`);
  }
};
