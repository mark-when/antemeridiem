declare global {
  interface Window {
    envVars?: { [key: string]: any };
  }
}

export const isElectron = () =>
  typeof window.envVars !== "undefined" && window.envVars.isElectron;

export const isElectronDev = () =>
  typeof window.envVars !== "undefined" && window.envVars.isElectronDev;

export const isMacOS = () =>
  isElectron() && window.envVars?.platform === "darwin";
