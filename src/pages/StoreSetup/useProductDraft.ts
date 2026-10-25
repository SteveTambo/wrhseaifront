import { useReducer } from "react";
import type { ShoeSizeSystem } from "../../lib/shoeSizes";

export const emptyProductForm = {
  title: "",
  description: "",
  // Numbers when loaded from a listing, strings while the merchant types.
  price: "" as string | number,
  quantity: "" as string | number,
  acceptedPaymentMethods: ["USDC"],
  type: "normal",
  eventStage: "upcoming",
  eventDate: "",
  vendor: "",
  isNew: false,
  isConsignment: false,
  supplierWallet: "",
  categoryIds: [] as string[],
  subCategoryIds: [] as string[],
  sizes: [] as string[],
  shoeSizeSystem: "EU" as ShoeSizeSystem,
  sizeInventory: null as Record<string, number> | null,
  legacySizeInventoryQuantity: null as number | null,
  areaId: "",
};

export type ProductDraft = typeof emptyProductForm;
type ProductDraftField = keyof ProductDraft;
export type ProductDraftAction =
  | { type: "replace"; form: ProductDraft }
  | { type: "set-field"; field: ProductDraftField; value: unknown }
  | {
      type: "toggle-id";
      field: "categoryIds" | "subCategoryIds" | "acceptedPaymentMethods";
      checked: boolean;
      value: string;
    };

function productFormReducer(
  state: ProductDraft,
  action: ProductDraftAction,
): ProductDraft {
  switch (action.type) {
    case "replace":
      return action.form;
    case "set-field":
      return { ...state, [action.field]: action.value } as ProductDraft;
    case "toggle-id":
      return {
        ...state,
        [action.field]: action.checked
          ? [...state[action.field], action.value]
          : state[action.field].filter((value) => value !== action.value),
      };
  }
}

export default function useProductDraft() {
  return useReducer(productFormReducer, emptyProductForm);
}
