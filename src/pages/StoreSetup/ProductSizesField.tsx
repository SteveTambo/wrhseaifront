import type { SetProductField } from "./ProductFormFields.types";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

const FASHION_SIZES = ["S", "M", "L", "XL", "XXL"] as const;
const SNEAKER_SIZES = Array.from(
  { length: 14 },
  (_, index) => `EU ${index + 35}`,
);

export default function ProductSizesField({
  sizes,
  setField,
  kind = "fashion",
}: {
  sizes: string[];
  setField: SetProductField;
  kind?: "fashion" | "sneakers";
}) {
  const { t } = useTranslation();
  const availableSizes = kind === "sneakers" ? SNEAKER_SIZES : FASHION_SIZES;
  const selected = new Set(sizes);
  const toggleSize = (size: string, checked: boolean) => {
    const next = checked
      ? [...sizes.filter((entry) => entry !== size), size]
      : sizes.filter((entry) => entry !== size);
    setField("sizes")({ target: { value: next } });
  };

  return (
    <fieldset className="item productSizesField">
      <legend>
        {kind === "sneakers"
          ? t("merchant.productSizesField.availableShoeSizes")
          : t("merchant.productSizesField.availableSizes")}
      </legend>
      <div className="productSizesField__options">
        {availableSizes.map((size) => (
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
        {kind === "sneakers"
          ? t("merchant.productSizesField.chooseAvailableShoeSizes")
          : t("merchant.productSizesField.chooseTheSizesAvailableFor")}
      </small>
    </fieldset>
  );
}
