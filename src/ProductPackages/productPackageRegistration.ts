export type ProductPackageRegistration = {
  dispose(): void;
};

export const emptyProductPackageRegistration: ProductPackageRegistration = {
  dispose() {},
};
