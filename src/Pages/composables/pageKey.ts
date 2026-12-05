import type { InjectionKey } from "vue";
import type { PageInjections, PaneInjections } from "./pageInjections";

export const pageKey: InjectionKey<PageInjections> = Symbol();
export const paneKey: InjectionKey<PaneInjections> = Symbol();
