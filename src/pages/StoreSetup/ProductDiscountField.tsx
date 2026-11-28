import type { CSSProperties } from "react";
import type { ProductDraft } from "./useProductDraft";
import type { SetProductField } from "./ProductFormFields.types";
import "./ProductDiscountField.scss";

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
  const progress = (Math.max(0, Math.min(99, Number(value))) / 99) * 100;
  const progressStyle: CSSProperties & { "--discount-progress": string } = {
    "--discount-progress": `${progress}%`,
  };

  return (
    <div className="productDiscountField">
      <div className="productDiscountField__header">
        <label
          className="productDiscountField__label"
          htmlFor="discountPercent"
        >
          {label}
        </label>
        <output
          className={`productDiscountField__value${Number(value) > 0 ? " productDiscountField__value--active" : ""}`}
          htmlFor="discountPercent"
        >
          {percentOff}
        </output>
      </div>
      <input
        id="discountPercent"
        type="range"
        min={0}
        max={99}
        step={1}
        value={value}
        style={progressStyle}
        onChange={setField("discountPercent")}
      />
    </div>
  );
}
