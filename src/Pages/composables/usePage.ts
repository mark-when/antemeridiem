import { inject } from "vue";
import { pageKey } from "./pageKey";

export const usePage = () => {
  const page = inject(pageKey);
  if (!page) {
    throw new Error("Page not provided");
  }
  return page;
};
