import type { MaybeRef } from "vue";

export type MenuItem = {
  name: MaybeRef<string>;
  disabled?: MaybeRef<boolean>;
  checked?: MaybeRef<boolean>;
  action?: () => void | false;
  menu?: MaybeRef<MenuType[]>;
  role?: string;
  accelerator?: string;
};

export interface LinkMenuItem extends MenuItem {
  link: string;
}

export type MenuType = MenuItem | "spacer";
