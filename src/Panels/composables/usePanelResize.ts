import { useAppStore } from "@/App/appStore";
import { computed, ref } from "vue";

export const usePanelResize = (setNewWidth: (width: number) => void) => {
  const resizeXStarted = ref(false);
  const resizeStartX = ref(0);
  const xDiff = ref(0);
  const appStore = useAppStore();

  const pageX = (e: MouseEvent | TouchEvent) =>
    e instanceof MouseEvent ? e.pageX : e.touches[0].pageX;

  const stop = () => {
    document.removeEventListener("mouseup", resizeMouseUp);
    document.removeEventListener("touchend", resizeMouseUp);
    document.removeEventListener("mousemove", resizeMouseMove);
    document.removeEventListener("touchmove", resizeMouseMove);
    document.removeEventListener("keydown", escapeListener);
    appStore.clearGlobalClass();
  };

  const escapeListener = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      resizeXStarted.value = false;
      xDiff.value = 0;
      stop();
    }
  };

  const resizeMouseMove = (e: MouseEvent | TouchEvent) => {
    if (resizeXStarted.value) {
      xDiff.value = pageX(e) - resizeStartX.value;
    }
  };

  const resizeMouseUp = (e: MouseEvent | TouchEvent) => {
    resizeXStarted.value = false;

    if (xDiff.value) {
      setNewWidth(xDiff.value);
      // TODO: cookie
      xDiff.value = 0;
    }
    stop();
  };

  const resizeMouseDown = (e: MouseEvent | TouchEvent) => {
    resizeXStarted.value = true;
    resizeStartX.value = pageX(e);

    document.addEventListener("mousemove", resizeMouseMove);
    document.addEventListener("mouseup", resizeMouseUp);
    document.addEventListener("touchmove", resizeMouseMove);
    document.addEventListener("touchend", resizeMouseUp);
    document.addEventListener("keydown", escapeListener);

    appStore.setGlobalClass("resizing");
  };

  return {
    xDiff,
    resizeMouseDown,
    resizing: resizeXStarted,
  };
};
