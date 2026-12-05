import { computed, onMounted, onUnmounted, ref } from "vue";
import { isElectron } from "./isElectron";
import type { ElectronUpdateInfo } from "@/types/desktopElectron";

const updateInfo = ref<ElectronUpdateInfo | null>(null);
const initialized = ref(false);
let disposeUpdateListener: (() => void) | undefined;

export const useElectronUpdate = () => {
  onMounted(() => {
    if (!isElectron() || initialized.value) {
      return;
    }

    initialized.value = true;
    window.electronAPI?.getElectronUpdateStatus?.().then((info) => {
      updateInfo.value = info;
    });
    disposeUpdateListener = window.electronAPI?.onElectronUpdateDownloaded?.(
      (info) => {
        updateInfo.value = info;
      },
    );
  });

  onUnmounted(() => {
    disposeUpdateListener?.();
    disposeUpdateListener = undefined;
    initialized.value = false;
  });

  const installElectronUpdate = async () => {
    const didStartInstall = await window.electronAPI?.installElectronUpdate?.();
    if (didStartInstall) {
      updateInfo.value = null;
    }
    return !!didStartInstall;
  };

  return {
    electronUpdateAvailable: computed(() => !!updateInfo.value),
    electronUpdateInfo: updateInfo,
    installElectronUpdate,
  };
};
