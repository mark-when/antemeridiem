import { productUi as localUi } from "./localProductUi";
import type { ProductUiContributions } from "./productUi";
import type { ProductPackageRegistration } from "./productPackageRegistration";

/** Trusted startup composition, supplied before stores and components start. */
export interface ProductComposition {
  id: string;
  displayName?: string;
  hostedServices?: boolean;
  ui?: ProductUiContributions;
  register?(): ProductPackageRegistration;
}

export const localComposition: ProductComposition = { id: "local" };

// Startup-only state for this application instance. Contributions are selected
// before Vue setup runs; changing products at runtime is not supported.
export let productUi = localUi;
export let productName = "Ante Meridiem";
export let hostedServicesEnabled = false;
let activeComposition: symbol | undefined;

export const configureProductComposition = (
  composition: ProductComposition = localComposition,
) => {
  if (activeComposition) {
    throw new Error("A product is already configured for this application");
  }
  const registration = Symbol(composition.id);
  activeComposition = registration;
  productUi = composition.ui ?? localUi;
  productName = composition.displayName ?? "Ante Meridiem";
  hostedServicesEnabled = composition.hostedServices ?? false;
  return () => {
    if (activeComposition !== registration) return;
    activeComposition = undefined;
    productUi = localUi;
    productName = "Ante Meridiem";
    hostedServicesEnabled = false;
  };
};
