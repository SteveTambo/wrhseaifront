import type { SetProductField } from "./ProductFormFields.types";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

const FASHION_SIZES = ["S", "M", "L", "XL", "XXL"] as const;

export default function ProductSizesField({
  sizes,
  setField,
}: {
  sizes: string[];
  setField: SetProductField;
}) {
  const { t } = useTranslation();
  const selected = new Set(sizes);
  const toggleSize = (size: string, checked: boolean) => {
    const next = checked
      ? [...sizes.filter((entry) => entry !== size), size]
      : sizes.filter((entry) => entry !== size);
    setField("sizes")({ target: { value: next } });
  };

  return (
    <fieldset className="item productSizesField">
      <legend>{t("merchant.productSizesField.availableSizes")}</legend>
      <div className="productSizesField__options">
        {FASHION_SIZES.map((size) => (
          <label key={size}>
            <input
              type="checkbox"
              value={size}
              checked={selected.has(size)}
              onChange={(event) => toggleSize(size, event.target.checked)}
            />
            <span>{size}</span>
          </label>
        ))}
      </div>
      <small>
        {t("merchant.productSizesField.chooseTheSizesAvailableFor")}
      </small>
    </fieldset>
  );
}
