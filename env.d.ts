/// <reference types="vite/client" />

declare global {
  interface Window {
    envVars?: { [key: string]: any };
  }
}

export {};
