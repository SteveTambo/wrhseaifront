import { useReducer } from "react";

export const emptyProductForm = {
  title: "",
  description: "",
  price: "",
  quantity: "",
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
  areaId: "",
};

export type ProductDraft = typeof emptyProductForm;
type ProductDraftField = keyof ProductDraft;
type ProductDraftAction =
  | { type: "replace"; form: ProductDraft }
  | { type: "set-field"; field: ProductDraftField; value: unknown }
  | {
      type: "toggle-id";
      field: "categoryIds" | "subCategoryIds";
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
