import { useRegisterSW } from "virtual:pwa-register/vue";
import { ref, nextTick, reactive, computed } from "vue";
import { useLocalStorage } from "@vueuse/core";

type InstallPromptEvent = Event & {
  prompt: () => void;
  userChoice: Promise<{ outcome: "dismissed" | "accepted" }>;
};

const updateIntervalMS = 60 * 10 * 1000;

export const usePwa = () => {
  const isInstalled = computed(() => {
    const ua = navigator.userAgent;
    const ios = ua.match(/iPhone|iPad|iPod/);
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    const installed = !!(standalone || (ios && !ua.match(/Safari/)));
    return installed;
  });

  const hideInstall = useLocalStorage("hidePwaInstallPrompt", false);
  const showInstallPrompt = ref(false);
  let install: () => Promise<void> = () => Promise.resolve();
  let cancelInstall: () => void = () => {};

  let deferredPrompt: InstallPromptEvent | undefined;

  const beforeInstallPrompt = (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as InstallPromptEvent;
    showInstallPrompt.value = true;
  };

  window.addEventListener("beforeinstallprompt", beforeInstallPrompt);
  window.addEventListener("appinstalled", () => {
    deferredPrompt = undefined;
    showInstallPrompt.value = false;
  });

  cancelInstall = () => {
    deferredPrompt = undefined;
    showInstallPrompt.value = false;
    window.removeEventListener("beforeinstallprompt", beforeInstallPrompt);
    hideInstall.value = true;
  };

  install = async () => {
    if (!showInstallPrompt.value || !deferredPrompt) {
      showInstallPrompt.value = false;
      return;
    }

    showInstallPrompt.value = false;
    await nextTick();
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
  };

  const { needRefresh, updateServiceWorker } = useRegisterSW({
    onRegisteredSW(swScriptUrl, registration) {
      if (registration) {
        setInterval(async () => {
          if (!(!registration.installing && navigator)) return;

          if ("connection" in navigator && !navigator.onLine) return;

          const resp = await fetch(swScriptUrl, {
            cache: "no-store",
            headers: {
              cache: "no-store",
              "cache-control": "no-cache",
            },
          });

          if (resp?.status === 200) await registration.update();
        }, updateIntervalMS);
      }
    },
  });

  return {
    needRefresh,
    updateServiceWorker,
    showInstallPrompt,
    install,
    cancelInstall,
    isInstalled,
  };
};
