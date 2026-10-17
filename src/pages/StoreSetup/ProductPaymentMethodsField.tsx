import type { ProductDraft } from "./useProductDraft";
import type { ToggleProductId } from "./ProductFormFields.types";

const PAYMENT_METHODS = [
  { value: "USDC", label: "USDC", hint: "USD-pegged checkout" },
  { value: "HBX", label: "$HBX", hint: "WRHSE token checkout" },
] as const;

export default function ProductPaymentMethodsField({
  form,
  toggleId,
}: {
  form: ProductDraft;
  toggleId: ToggleProductId;
}) {
  return (
    <div
      className="item checkboxGroup acceptedPaymentMethods"
      role="group"
      aria-labelledby="acceptedPaymentMethodsLabel"
    >
      <span className="groupLabel" id="acceptedPaymentMethodsLabel">
        Accepted payment currencies <span className="required">*</span>
      </span>
      <div className="checkboxList">
        {PAYMENT_METHODS.map((method) => (
          <label
            className="checkboxItem"
            htmlFor={`accepted-payment-${method.value}`}
            aria-label={method.label}
            key={method.value}
          >
            <input
              id={`accepted-payment-${method.value}`}
              type="checkbox"
              value={method.value}
              checked={form.acceptedPaymentMethods.includes(method.value)}
              onChange={toggleId("acceptedPaymentMethods")}
            />
            <span>
              <strong>{method.label}</strong>
              <small>{method.hint}</small>
            </span>
          </label>
        ))}
      </div>
      <span className="fieldHint">
        HBX appears at checkout only when this listing accepts it.
      </span>
    </div>
  );
}
