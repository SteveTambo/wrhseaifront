import type { ProductDraft } from "./useProductDraft";
import type { SetProductField } from "./ProductFormFields.types";

interface Props {
  value: ProductDraft["discountPercent"];
  setField: SetProductField;
  label: string;
  percentOff: string;
}

export default function ProductDiscountField({
  value,
  setField,
  label,
  percentOff,
}: Props) {
  return (
    <div className="item">
      <label htmlFor="discountPercent">{label}</label>
      <input
        id="discountPercent"
        type="range"
        min={0}
        max={99}
        step={1}
        value={value}
        onChange={setField("discountPercent")}
      />
      <output htmlFor="discountPercent">{percentOff}</output>
    </div>
  );
}
