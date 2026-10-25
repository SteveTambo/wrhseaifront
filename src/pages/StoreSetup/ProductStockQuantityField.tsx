import type { SetProductField } from "./ProductFormFields.types";

export default function ProductStockQuantityField({
  label,
  quantity,
  disabled = false,
  readOnly = false,
  setField,
}: {
  label: string;
  quantity: string | number;
  disabled?: boolean;
  readOnly?: boolean;
  setField: SetProductField;
}) {
  return (
    <div className="item">
      <label htmlFor="quantity">
        {label} <span className="required">*</span>
      </label>
      <input
        id="quantity"
        type="number"
        min={0}
        step={1}
        value={disabled ? "" : quantity}
        disabled={disabled}
        readOnly={readOnly}
        onChange={setField("quantity")}
        required
      />
    </div>
  );
}
