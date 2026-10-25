import type { SetProductField } from "./ProductFormFields.types";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  displayShoeSize,
  SHOE_SIZE_SYSTEMS,
  type ShoeSizeSystem,
} from "../../lib/shoeSizes";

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
  shoeSizeSystem = "EU",
}: {
  sizes: string[];
  setField: SetProductField;
  kind?: "fashion" | "sneakers";
  sizeInventory?: Record<string, number> | null;
  legacyInventoryQuantity?: number | null;
  shoeSizeSystem?: ShoeSizeSystem;
}) {
  const { t } = useTranslation();
  const availableSizes =
    kind === "sneakers"
      ? SNEAKER_SIZES.map((size) => ({
          canonical: size,
          display: displayShoeSize(size, shoeSizeSystem)!,
        }))
      : FASHION_SIZES.map((size) => ({ canonical: size, display: size }));
  const selected = new Set(sizes);
  const toggleSize = (canonicalSize: string, checked: boolean) => {
    const next = checked
      ? [...sizes.filter((entry) => entry !== canonicalSize), canonicalSize]
      : sizes.filter((entry) => entry !== canonicalSize);
    setField("sizes")({ target: { value: next } });
    if (kind === "sneakers") {
      const inventory = { ...(sizeInventory ?? {}) };
      if (checked) inventory[canonicalSize] = 0;
      else delete inventory[canonicalSize];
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
          ? t("merchant.productSizesField.availableShoeSizes", {
              system: t(`product.shoeSizeSystems.${shoeSizeSystem}`),
            })
          : t("merchant.productSizesField.availableSizes")}
      </legend>
      {kind === "sneakers" && (
        <label className="productSizesField__system">
          <span>{t("merchant.productSizesField.shoeSizeSystem")}</span>
          <select
            aria-label={t("merchant.productSizesField.shoeSizeSystem")}
            value={shoeSizeSystem}
            onChange={(event) =>
              setField("shoeSizeSystem")({
                target: { value: event.target.value as ShoeSizeSystem },
              })
            }
          >
            {SHOE_SIZE_SYSTEMS.map((system) => (
              <option key={system} value={system}>
                {t(`product.shoeSizeSystems.${system}`)}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="productSizesField__options">
        {availableSizes.map(({ canonical, display }) => (
          <div className="productSizesField__option" key={canonical}>
            <label>
              <input
                type="checkbox"
                value={canonical}
                checked={selected.has(canonical)}
                disabled={
                  kind === "sneakers" &&
                  selected.has(canonical) &&
                  (sizeInventory?.[canonical] ?? 0) > 0
                }
                onChange={(event) =>
                  toggleSize(canonical, event.target.checked)
                }
              />
              <span>{display}</span>
            </label>
            {kind === "sneakers" && selected.has(canonical) && (
              <input
                aria-label={t(
                  "merchant.productSizesField.quantityForShoeSize",
                  {
                    size: display,
                  },
                )}
                type="number"
                min={0}
                step={1}
                value={sizeInventory?.[canonical] ?? 0}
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
              system: t(`product.shoeSizeSystems.${shoeSizeSystem}`),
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
