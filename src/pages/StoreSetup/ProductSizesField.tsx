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
  sizeInventory,
  legacyInventoryQuantity,
}: {
  sizes: string[];
  setField: SetProductField;
  kind?: "fashion" | "sneakers";
  sizeInventory?: Record<string, number> | null;
  legacyInventoryQuantity?: number | null;
}) {
  const { t } = useTranslation();
  const availableSizes = kind === "sneakers" ? SNEAKER_SIZES : FASHION_SIZES;
  const selected = new Set(sizes);
  const toggleSize = (size: string, checked: boolean) => {
    const next = checked
      ? [...sizes.filter((entry) => entry !== size), size]
      : sizes.filter((entry) => entry !== size);
    setField("sizes")({ target: { value: next } });
    if (kind === "sneakers") {
      const inventory = { ...(sizeInventory ?? {}) };
      if (checked) inventory[size] = 0;
      else delete inventory[size];
      setField("sizeInventory")({ target: { value: inventory } });
      setField("quantity")({
        target: {
          value: Object.values(inventory).reduce(
            (sum, count) => sum + count,
            0,
          ),
        },
      });
    }
  };
  const updateSizeQuantity = (size: string, quantity: number) => {
    const inventory = { ...(sizeInventory ?? {}), [size]: quantity };
    setField("sizeInventory")({ target: { value: inventory } });
    setField("quantity")({
      target: {
        value: Object.values(inventory).reduce((sum, count) => sum + count, 0),
      },
    });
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
          <div className="productSizesField__option" key={size}>
            <label>
              <input
                type="checkbox"
                value={size}
                checked={selected.has(size)}
                disabled={
                  kind === "sneakers" &&
                  selected.has(size) &&
                  (sizeInventory?.[size] ?? 0) > 0
                }
                onChange={(event) => toggleSize(size, event.target.checked)}
              />
              <span>{size}</span>
            </label>
            {kind === "sneakers" && selected.has(size) && (
              <input
                aria-label={t(
                  "merchant.productSizesField.quantityForShoeSize",
                  {
                    size,
                  },
                )}
                type="number"
                min={0}
                step={1}
                value={sizeInventory?.[size] ?? 0}
                onChange={(event) =>
                  updateSizeQuantity(size, Number(event.target.value) || 0)
                }
              />
            )}
          </div>
        ))}
      </div>
      <small>
        {kind === "sneakers"
          ? t("merchant.productSizesField.chooseAvailableShoeSizes")
          : t("merchant.productSizesField.chooseTheSizesAvailableFor")}
      </small>
      {kind === "sneakers" &&
        legacyInventoryQuantity !== null &&
        legacyInventoryQuantity !== undefined && (
          <small>
            {t("merchant.productSizesField.allocateLegacyStock", {
              quantity: legacyInventoryQuantity,
            })}
          </small>
        )}
    </fieldset>
  );
}
