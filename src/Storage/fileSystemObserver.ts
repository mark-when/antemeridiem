export const hasFileSystemObserver = () =>
  typeof (window as any).FileSystemObserver === "function";

export type FileSystemObserverCleanup = () => void;

export const observeFileSystemHandle = (
  handle: FileSystemHandle,
  onChange: () => void,
  options: Record<string, any> = {}
): FileSystemObserverCleanup => {
  const ObserverCtor = (window as any).FileSystemObserver;
  if (!ObserverCtor) {
    return () => {};
  }

  try {
    const observer = new ObserverCtor((records: any[]) => {
      try {
        onChange();
      } catch (e) {
        console.error(e);
      }
    });

    try {
      observer.observe(handle, { recursive: false, ...options });
    } catch (e) {
      console.warn("FileSystemObserver.observe failed", e);
      return () => observer.disconnect?.();
    }

    return () => observer.disconnect?.();
  } catch (e) {
    console.warn("FileSystemObserver unavailable", e);
    return () => {};
  }
};
