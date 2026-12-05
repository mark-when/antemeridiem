import { productUi } from "@/ProductPackages/productComposition";
import {
  createRouter,
  createWebHistory,
  createWebHashHistory,
} from "vue-router";
import type { Component } from "vue";
import { isElectron } from "@/App/composables/isElectron";

export const useRouter = (appComponent: Component) => {
  const router = createRouter({
    history: isElectron()
      ? createWebHashHistory(import.meta.env.BASE_URL)
      : createWebHistory(import.meta.env.BASE_URL),
    routes: [
      ...productUi.routes,
      {
        path: "/:user?/:timeline(.*)?",
        name: "home",
        component: appComponent,
      },
    ],
  });
  return router;
};
