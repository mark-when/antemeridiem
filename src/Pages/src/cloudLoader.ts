import type { Loader } from "./Page";
import {
  DocumentProviderUnavailableError,
  getOptionalDocumentLoaderForPath,
} from "@/Documents/documentHost";

/** Resolve the optional provider when loading, including restored cloud tabs. */
export function cloudLoader(path: string, redirect: boolean = true): Loader {
  return () => {
    const load = getOptionalDocumentLoaderForPath(path, redirect);
    return load ? load() : { error: new DocumentProviderUnavailableError() };
  };
}
