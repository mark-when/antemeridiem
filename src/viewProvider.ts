import type { defineAsyncComponent } from "vue";

export interface ViewCapabilities {
  edit?: boolean;
  hoveringEvent?: boolean;
  mobile?: boolean;
  jumpToEvent?: boolean;
}

export interface ViewUses {
  tags?: boolean;
  drawerDescription?: boolean;
  sort?: boolean;
  pages?: boolean;
  jump?: boolean;
}

export interface ViewSetting {
  name: string;
  iconSvg: string;
}

export interface ViewProvider {
  name: string;
  iconSvgPath: string;
  screenshots?: string[];
  description?: string;
  by?: string;
  repo?: string;
}
