declare global {
  interface Window {
    envVars?: { [key: string]: any };
  }
}

const DEV_API_ORIGIN =
  import.meta.env.VITE_DEV_API_ORIGIN || "http://localhost:8988";
const PROD_API_ORIGIN =
  import.meta.env.VITE_PROD_API_ORIGIN || "https://meridiem.markwhen.com";

export const isElectron = () =>
  typeof window.envVars !== "undefined" && window.envVars.isElectron;

export const isElectronDev = () =>
  typeof window.envVars !== "undefined" && window.envVars.isElectronDev;

export const isMacOS = () =>
  isElectron() && window.envVars?.platform === "darwin";

export const baseApiUrl = () =>
  isElectron()
    ? isElectronDev()
      ? DEV_API_ORIGIN
      : PROD_API_ORIGIN
    : "";
