import { createApp } from "vue";
import ui from "@nuxt/ui/vue-plugin";
import "../index.css";
import App from "./App.vue";
import Root from "../Root.vue";
import { useRouter } from "../router";
import { createHead } from "@vueuse/head";
import { setupElectronDeepLinking } from "../electronDeepLink";
import { setupElectronNativeFiles } from "../electronNativeFiles";
import { setupElectronMenu } from "@/Toolbar/setupElectronMenu";
import { pinia } from "./pinia";
import {
  configureProductComposition,
  productName,
  type ProductComposition,
} from "@/ProductPackages/productComposition";
import { emptyProductPackageRegistration } from "@/ProductPackages/productPackageRegistration";

/** Mount the shared application; its default composition is entirely local. */
export const startApplication = (composition?: ProductComposition) => {
  const disposeComposition = configureProductComposition(composition);
  let registration = emptyProductPackageRegistration;
  try {
    registration = composition?.register?.() ?? registration;
  } catch (error) {
    // Optional service failure must not prevent local editing and recovery.
    console.error(`Could not register ${productName} product packages`, error);
  }

  const app = createApp(Root);
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    try {
      registration.dispose();
    } finally {
      disposeComposition();
    }
  };
  app.onUnmount(dispose);
  try {
    const router = useRouter(App);
    setupElectronDeepLinking(router);
    app.use(pinia);
    app.use(router);
    app.use(createHead());
    app.use(ui);
    setupElectronMenu(pinia);
    setupElectronNativeFiles(pinia);
    app.mount("#app");
    return { app, router, pinia };
  } catch (error) {
    dispose();
    throw error;
  }
};
