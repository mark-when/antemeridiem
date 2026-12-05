import { getOptionalHostCatalogApi } from "@/AppServices/applicationHost";

/** Fetch only when a trusted product supplies a catalog service. */
export const getCommunityCommands = async () => {
  try {
    return (await getOptionalHostCatalogApi()?.readCommunityCommands()) ?? [];
  } catch {
    console.error("Could not load community commands");
    return [];
  }
};
