import type { ProductDraft } from "./useProductDraft";
import type {
  MerchantCategory,
  MerchantSubCategory,
} from "../../api/storeCatalogSchemas";
import type { StoreProfile } from "../../api/storeProfileApi";

export type StoreAreas = NonNullable<StoreProfile["areas"]>;
export type SetProductField = (
  field: keyof ProductDraft,
) => (event: { target: { value: unknown } }) => void;
export type ToggleProductId = (
  field: "categoryIds" | "subCategoryIds" | "acceptedPaymentMethods",
) => (event: { target: { value: string; checked: boolean } }) => void;
export type SetProductChecked = (
  field: keyof ProductDraft,
) => (event: { target: { checked: boolean } }) => void;

export interface ProductFormFieldsProps {
  isEditMode: boolean;
  form: ProductDraft;
  setField: SetProductField;
  toggleId: ToggleProductId;
  storeLookupFailed: boolean;
  isEventListing: boolean | null;
  isCinemaListing?: boolean;
  isFashionListing?: boolean;
  isSneakerListing?: boolean;
  wasEventListing?: boolean;
  isPublicStore: boolean | null;
  categories: MerchantCategory[];
  subCategories: MerchantSubCategory[];
  storeAreas: StoreAreas;
  setChecked: SetProductChecked;
}
