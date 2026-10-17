import type { Dispatch } from "react";
import type { ProductDraft, ProductDraftAction } from "./useProductDraft";

export default function useProductDraftControls(
  dispatchForm: Dispatch<ProductDraftAction>,
) {
  const setField =
    (field: keyof ProductDraft) => (event: { target: { value: unknown } }) =>
      dispatchForm({ type: "set-field", field, value: event.target.value });
  const setChecked =
    (field: keyof ProductDraft) => (event: { target: { checked: boolean } }) =>
      dispatchForm({ type: "set-field", field, value: event.target.checked });

  const toggleId =
    (field: "categoryIds" | "subCategoryIds" | "acceptedPaymentMethods") =>
    (event: { target: { value: string; checked: boolean } }) => {
      const { value, checked } = event.target;
      dispatchForm({ type: "toggle-id", field, value, checked });
    };

  return { setField, setChecked, toggleId };
}
