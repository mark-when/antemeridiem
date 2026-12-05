import { test as base, expect, type Page } from "@playwright/test";

// Run every local test without an account, API server, or external network.
export const test = base.extend<{ cloudRequests: string[] }>({
  cloudRequests: [
    async ({ page, baseURL }, use) => {
      const cloudRequests: string[] = [];
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.route("**/*", async (route) => {
        const url = new URL(route.request().url());
        if (
          url.origin !== new URL(baseURL!).origin ||
          url.pathname.startsWith("/api/") ||
          url.pathname.startsWith("/markwhen/client-config") ||
          url.pathname === "/owner/imported.json"
        ) {
          cloudRequests.push(url.href);
          return route.abort();
        }
        return route.continue();
      });
      await use(cloudRequests);
      expect(errors, "uncaught browser errors").toEqual([]);
      expect(cloudRequests, "unexpected hosted requests").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const visibleEditors = (page: Page) =>
  page.locator(".cm-content:visible");

export const documentPanes = (page: Page) =>
  page.getByRole("region", { name: /^Document pane \d+$/ });

export const createDraft = async (page: Page, paneIndex = 0) => {
  const pane = documentPanes(page).nth(paneIndex);
  if (await pane.locator(".cm-content:visible").count()) {
    await pane.getByRole("button", { name: "New tab", exact: true }).click();
  }
  await pane.getByRole("button", { name: "New .mw", exact: true }).click();
  await expect(pane.locator(".cm-content:visible")).toHaveCount(1);
  const tab = pane.getByRole("button", { name: /^\* Untitled .*\.mw$/ }).last();
  await expect(tab).toBeVisible();
  return (await tab.innerText()).trim().replace(/^\* /, "");
};

export const switchDocument = async (
  page: Page,
  name: string,
  paneIndex?: number,
) => {
  if (paneIndex !== undefined) {
    await documentPanes(page)
      .nth(paneIndex)
      .getByRole("button", { name: `* ${name}`, exact: true })
      .click();
    return;
  }
  await page
    .locator("#sidebarPanel")
    .getByRole("treeitem", { name, exact: true })
    .click();
};

// Check the durable text through the references startup will actually restore.
// Split panes have separate page entries pointing to the same saved draft.
export const savedDraftTexts = (page: Page, name: string) =>
  page.evaluate((name) => {
    const saved: {
      pages?: {
        storage?: { type?: string; name?: string; lastUsedKey?: string };
      }[];
    } = JSON.parse(localStorage.getItem("pages") || "{}");
    return (saved.pages ?? [])
      .filter(
        ({ storage }) => storage?.type === "draft" && storage.name === name,
      )
      .map(({ storage }) => {
        const key = storage?.lastUsedKey;
        return key
          ? (JSON.parse(localStorage.getItem(key) || "{}").rawString ?? null)
          : null;
      });
  }, name);
