export const normalizePath = (s: string) =>
  s
    .split("/")
    .filter((p) => !!p)
    .join("/");
