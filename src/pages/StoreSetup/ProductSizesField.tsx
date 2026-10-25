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
  const availableSizes =
    kind === "sneakers"
      ? SNEAKER_SIZES.map((size) => ({
          canonical: size,
          display: size.replace("EU ", ""),
        }))
      : FASHION_SIZES.map((size) => ({ canonical: size, display: size }));
  const selected = new Set(sizes);
  const toggleSize = (canonicalSize: string, checked: boolean) => {
    const next = checked
      ? [...sizes.filter((entry) => entry !== canonicalSize), canonicalSize]
      : sizes.filter((entry) => entry !== canonicalSize);
    setField("sizes")({ target: { value: next } });
    if (kind === "sneakers" || kind === "fashion") {
      const inventory = Object.fromEntries(
        next.map((size) => [
          size,
          sizeInventory?.[size] ??
            (kind === "fashion" && sizes.includes(size) ? 100 : 0),
        ]),
      );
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
    const inventory = Object.fromEntries(
      sizes.map((selectedSize) => [
        selectedSize,
        selectedSize === size
          ? quantity
          : (sizeInventory?.[selectedSize] ?? (kind === "fashion" ? 100 : 0)),
      ]),
    );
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
          ? t("merchant.productSizesField.availableShoeSizes", {
              system: t("product.shoeSizeSystems.EU"),
            })
          : t("merchant.productSizesField.availableSizes")}
      </legend>
      <div className="productSizesField__options">
        {availableSizes.map(({ canonical, display }) => (
          <div className="productSizesField__option" key={canonical}>
            <label>
              <input
                type="checkbox"
                value={canonical}
                checked={selected.has(canonical)}
                disabled={
                  selected.has(canonical) &&
                  (sizeInventory?.[canonical] ??
                    (kind === "fashion" ? 100 : 0)) > 0
                }
                onChange={(event) =>
                  toggleSize(canonical, event.target.checked)
                }
              />
              <span>{display}</span>
            </label>
            {selected.has(canonical) && (
              <input
                aria-label={t(
                  kind === "sneakers"
                    ? "merchant.productSizesField.quantityForShoeSize"
                    : "merchant.productSizesField.quantityForSize",
                  {
                    size: display,
                  },
                )}
                type="number"
                min={0}
                step={1}
                value={
                  sizeInventory?.[canonical] ?? (kind === "fashion" ? 100 : 0)
                }
                onChange={(event) =>
                  updateSizeQuantity(canonical, Number(event.target.value) || 0)
                }
              />
            )}
          </div>
        ))}
      </div>
      <small>
        {kind === "sneakers"
          ? t("merchant.productSizesField.chooseAvailableShoeSizes", {
              system: t("product.shoeSizeSystems.EU"),
            })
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
