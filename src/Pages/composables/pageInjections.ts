import type { ComputedRef } from "vue";
import type { useProvidePage } from "./useProvidePage";

export type PageInjections = ReturnType<typeof useProvidePage>;
export type PaneInjections = ComputedRef<{ paneId: number }>;
