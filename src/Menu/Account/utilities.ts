import { type SomePage, PendingPage } from "@/Pages/src/Page";

export const pathWithSlash = (p: string) => {
  if (p.startsWith("/")) return p;
  return "/" + p;
};

export const isCloudPage = (page: SomePage | undefined, path: string) => {
  const withSlash = pathWithSlash(path);
  if (page) {
    if (page instanceof PendingPage) {
      return pathWithSlash(page.name) === withSlash ? page.id : -1;
    } else if (page.storage.providerMetadata) {
      return pathWithSlash(page.storage.providerMetadata.path) === withSlash ? page.id : -1;
    }
  }
  return -1;
};
