import type { Locator, Page } from "@playwright/test";
import { test as localTest, expect, documentPanes } from "../local/fixtures";

type BridgeCommand = { type: string; payload: Record<string, unknown> };
type BridgeMessage = { type: string; payload?: Record<string, unknown> };

declare global {
  interface Window {
    editorMessages: BridgeMessage[];
    meridiemEditor: { receive(command: BridgeCommand): void };
  }
}

export const send = (page: Page, command: BridgeCommand) =>
  page.evaluate((command) => window.meridiemEditor.receive(command), command);

export const messages = (page: Page, type: string) =>
  page.evaluate(
    (type) => window.editorMessages.filter((message) => message.type === type),
    type,
  );

type EditorHost = {
  editor: Locator;
  load(text: string, format?: "markwhen" | "markdown"): Promise<void>;
  undo(): Promise<void>;
  redo(): Promise<void>;
};

export const test = localTest.extend<{ host: EditorHost }>({
  host: async ({ page }, use, testInfo) => {
    const bridge = testInfo.project.metadata.host === "bridge";
    if (bridge) {
      await page.addInitScript(() => {
        window.editorMessages = [];
        Object.defineProperty(window, "webkit", {
          value: {
            messageHandlers: {
              meridiemEditor: {
                postMessage: (message: BridgeMessage) =>
                  window.editorMessages.push(message),
              },
            },
          },
        });
      });
      await page.goto("/");
      await expect
        .poll(() => messages(page, "ready"))
        .toEqual([{ type: "ready", payload: { protocolVersion: 2 } }]);
    }
    const editor = page.locator(".cm-content:visible").first();
    let localStarted = false;
    await use({
      editor,
      async load(text, format = "markwhen") {
        if (bridge) {
          await send(page, {
            type: "load",
            payload: { text, documentType: format },
          });
        } else {
          if (!localStarted) {
            await page.goto("/");
            localStarted = true;
          }
          const pane = documentPanes(page).first();
          if (await editor.count()) {
            await pane
              .getByRole("button", { name: "New tab", exact: true })
              .click();
          }
          await pane
            .getByRole("button", {
              name: format === "markwhen" ? "New .mw" : "New .md",
              exact: true,
            })
            .click();
          await editor.fill(text);
        }
        await expect(editor).toHaveText(text);
      },
      async undo() {
        if (bridge)
          await send(page, { type: "command", payload: { name: "undo" } });
        else await editor.press("ControlOrMeta+z");
      },
      async redo() {
        if (bridge)
          await send(page, { type: "command", payload: { name: "redo" } });
        else
          await editor.press(
            process.platform === "darwin" ? "Meta+Shift+z" : "Control+y",
          );
      },
    });
    if (bridge) expect(await messages(page, "fatalError")).toEqual([]);
  },
});

export { expect };
