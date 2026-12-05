import type { Router } from "vue-router";
import { isElectron } from "@/App/composables/isElectron";
import type { DesktopElectronAPI } from "@/types/desktopElectron";

const DESKTOP_SCHEME = "meridiem";

declare const window: Window & { electronAPI?: DesktopElectronAPI };

const shouldHandleLink = (link: string) =>
  link.startsWith(`${DESKTOP_SCHEME}://`);

const pushLoginFromDeepLink = (router: Router, link: string) => {
  try {
    if (!shouldHandleLink(link)) {
      return;
    }
    const parsed = new URL(link);
    const t = parsed.searchParams.get("t") || undefined;
    const redirect = parsed.searchParams.get("redirect") || undefined;
    const csrfToken =
      parsed.searchParams.get("csrfToken") || parsed.searchParams.get("csrf");

    const query: Record<string, string> = {};
    if (t) {
      query.t = t;
    }
    if (redirect) {
      query.redirect = redirect;
    }
    if (csrfToken) {
      query.csrfToken = csrfToken;
    }

    router.push({ name: "login", query });
  } catch (err) {
    console.error("Failed to handle deep link", err);
  }
};

export const setupElectronDeepLinking = (router: Router) => {
  const electronAPI = (
    window as unknown as {
      electronAPI?: DesktopElectronAPI;
    }
  ).electronAPI;

  if (!isElectron() || !electronAPI) {
    return;
  }

  const processed = new Set<string>();
  const handle = (link?: string | null) => {
    if (!link || processed.has(link)) {
      return;
    }
    processed.add(link);
    pushLoginFromDeepLink(router, link);
  };

  electronAPI.onDeepLink(handle);
  electronAPI
    .getInitialDeepLink?.()
    .then(handle)
    .catch(() => {});
};
