/** Build inputs owned by each product's package manifest. */
export interface ProductBuildManifest {
  id: string;
  entry: string;
  hostedServices: boolean;
  bundledVisualizations?: { id: string }[];
  startupScripts: {
    src: string;
    [attribute: string]: string | boolean | undefined;
  }[];
}
