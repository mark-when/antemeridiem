import { usePageStore } from "@/Pages/pageStore";
import { useStorageStore } from "@/Storage/storageStore";
import { defineStore } from "pinia";
import { watch, watchEffect } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Page, PendingPage } from "@/Pages/src/Page";
import { cloudLoader } from "@/Pages/src/cloudLoader";

export type RouteWatchState = "idle" | "error" | "loading";

export const useRouteWatcherStore = defineStore("routeWatcher", () => {
  const route = useRoute();
  const router = useRouter();
  const pageStore = usePageStore();
  const storageStore = useStorageStore();

  watchEffect(() => {
    if (!pageStore.hasInitted) return;
    const activePage = pageStore.activePage;
    if (!activePage) {
      router.replace("/");
      return;
    }
    if (activePage instanceof Page) {
      if (activePage.storage.providerMetadata) {
        router.replace(activePage.storage.providerMetadata.path);
        return;
      }
    } else if (activePage instanceof PendingPage) {
      if (activePage.storage?.type === "collab") {
        router.replace(activePage.name);
        return;
      }
    }
    router.replace("/");
  });

  // path
  watch(
    () => route.path,
    async () => {
      if (route.matched[0].name !== "home") {
        return;
      }
      if (route.path === "/_thankyou" || route.path === "_thankyou") {
        return;
      }
      if (Object.keys(route.params).length === 0 || !route.params.user) {
        return;
      }
      const { user, timeline } = route.params;
      storageStore.showingOpenDialog = false;
      const path = `/${user}/${timeline ? timeline : user}`;

      const pendingPage = () =>
        new PendingPage(path, {
          type: "collab",
          loader: cloudLoader(path),
        });

      if (
        pageStore.activePage instanceof PendingPage &&
        !pageStore.activePage.storage
      ) {
        pageStore.replaceActivePage(pendingPage());
        return;
      }
      pageStore.addOrGoToPage(pendingPage());
    },
    { immediate: true },
  );
});
