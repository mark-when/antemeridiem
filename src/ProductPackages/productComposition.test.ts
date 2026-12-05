import { afterEach, describe, expect, it } from "vitest";
import {
  configureProductComposition,
  hostedServicesEnabled,
  productName,
  productUi,
  type ProductComposition,
} from "./productComposition";

const disposers: (() => void)[] = [];
afterEach(() =>
  disposers
    .splice(0)
    .reverse()
    .forEach((dispose) => dispose()),
);

describe("startup product composition", () => {
  it("defaults to local UI without hosted services", () => {
    disposers.push(configureProductComposition());
    expect(hostedServicesEnabled).toBe(false);
    expect(productName).toBe("Ante Meridiem");
    expect(productUi.routes).toEqual([]);
    expect(productUi.settings).toEqual([]);
    expect(productUi.signInDialog).toBeUndefined();
  });

  it("rejects competing composition without replacing its UI or capabilities", () => {
    const ui = { routes: [], settings: [], signInDialog: {} };
    disposers.push(
      configureProductComposition({
        id: "connected",
        displayName: "Meridiem",
        hostedServices: true,
        ui,
      }),
    );
    expect(() => configureProductComposition()).toThrow("already configured");
    expect(hostedServicesEnabled).toBe(true);
    expect(productUi).toBe(ui);
    expect(productName).toBe("Meridiem");
  });

  it("does not let a stale disposer clear a later registration of the same product", () => {
    const composition: ProductComposition = {
      id: "connected",
      displayName: "Meridiem",
      hostedServices: true,
    };
    const disposeOld = configureProductComposition(composition);
    disposeOld();
    const disposeCurrent = configureProductComposition(composition);
    disposers.push(disposeCurrent);
    disposeOld();
    expect(hostedServicesEnabled).toBe(true);
    expect(productName).toBe("Meridiem");
    disposeCurrent();
    expect(hostedServicesEnabled).toBe(false);
    expect(productName).toBe("Ante Meridiem");
    expect(productUi.routes).toEqual([]);
  });
});
