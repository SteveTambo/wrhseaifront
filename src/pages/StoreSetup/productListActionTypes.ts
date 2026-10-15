export type Product = {
  id: string | number;
  title?: string;
  isPinned?: boolean;
  isShared?: boolean;
  sharedWith?: { id: string | number; username?: string }[];
  [key: string]: unknown;
};
/** The cached payload of the merchant products overview query. */
export type ProductsOverview = {
  products: Product[];
  productsSharedByMe: Product[];
  sharedProducts: Product[];
  [key: string]: unknown;
};
export type TeamMember = { userId: string | number; username?: string };
export type ProductListSetter = (
  value: Product[] | null | ((previous: Product[] | null) => Product[] | null),
) => void;
export type ProductArraySetter = (
  value: Product[] | ((previous: Product[]) => Product[]),
) => void;
export type ProductListActionOptions = {
  pendingDelete: Product | null;
  setPendingDelete: (value: Product | null) => void;
  setProducts: ProductListSetter;
  setProductsSharedByMe: ProductArraySetter;
  setError: (value: string | null) => void;
  pinningId: string | number | null;
  setPinningId: (value: string | number | null) => void;
  setSharedProducts: ProductArraySetter;
  shareTarget: Record<string, string>;
  sharingId: string | number | null;
  setSharingId: (value: string | number | null) => void;
  setShareSuccessId: (value: string | number | null) => void;
  products: Product[] | null;
  productsSharedByMe: Product[];
  teamMembers: TeamMember[];
  setShareTarget: (
    value:
      | Record<string, string>
      | ((previous: Record<string, string>) => Record<string, string>),
  ) => void;
  setUnsharingKeys: (
    value: string[] | ((previous: string[]) => string[]),
  ) => void;
  pinnedFirst: (items?: Product[]) => Product[];
};
