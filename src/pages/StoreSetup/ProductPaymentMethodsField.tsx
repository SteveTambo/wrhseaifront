import type { ProductDraft } from "./useProductDraft";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  const { t } = useTranslation();
  return (
    <div
      className="item checkboxGroup acceptedPaymentMethods"
      role="group"
      aria-labelledby="acceptedPaymentMethodsLabel"
    >
      <span className="groupLabel" id="acceptedPaymentMethodsLabel">
        {t("merchant.productPaymentMethodsField.acceptedPaymentCurrencies")}{" "}
        <span className="required">*</span>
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
        {t("merchant.productPaymentMethodsField.hbxAppearsAtCheckoutOnly")}
      </span>
    </div>
  );
}
