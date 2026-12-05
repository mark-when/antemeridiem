import type { Component } from "vue";
import type { RouteRecordRaw } from "vue-router";

export interface SettingsContribution {
  index: number;
  title: string;
  iconSvg: string;
  iconPath?: string;
  props?: Record<string, unknown>;
  component: Component;
}

/** First-party product UI selected at build time, not an extension registry. */
export interface ProductUiContributions {
  routes: RouteRecordRaw[];
  settings: SettingsContribution[];
  signInDialog?: Component;
  cloudSidebar?: Component;
  cloudDocuments?: Component;
  sharedDocuments?: Component;
  shareDialog?: Component;
  calendarDialog?: Component;
  exportOptions?: Component;
  editorUpload?: Component;
  paidBadge?: Component;
  applicationServices?: Component;
  documentTitle?: Component;
  rightSidebarViews?: {
    id: string;
    title: string;
    iconSvg: string;
    component: Component;
  }[];
  editorOverlay?: Component;
  hasEditorOverlay?: (pageId: number) => boolean;
  fileStatus?: Component;
  emptyPageFooter?: Component;
}
