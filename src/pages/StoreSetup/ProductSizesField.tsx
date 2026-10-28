import { useState } from "react";
import type { SetProductField } from "./ProductFormFields.types";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  LETTER_SIZES,
  MEN_SHIRT_COLLAR_SIZES,
  MEN_SUIT_SIZES,
  UK_DRESS_SIZES,
  WAIST_SIZES,
  fashionSizeSystem,
  type FashionSizeSystem,
} from "../../lib/fashionSizes";
import { apparelSizeLabel } from "../../lib/sizeAvailability";
const SNEAKER_SIZES = Array.from(
  { length: 14 },
  (_, index) => `EU ${index + 35}`,
);
type ProductSizesKind = "fashion" | "sneakers";
type AvailableSize = { canonical: string; display: string };

export default function ProductSizesField({
  sizes,
  setField,
  kind = "fashion",
  sizeInventory,
  legacyInventoryQuantity,
}: {
  sizes: string[];
  setField: SetProductField;
  kind?: ProductSizesKind;
  sizeInventory?: Record<string, number> | null;
  legacyInventoryQuantity?: number | null;
}) {
  const { t } = useTranslation();
  // Fashion listings keep one sizing system, which can only change when no
  // size is selected.
  const [fashionSystem, setFashionSystem] = useState<FashionSizeSystem>(() =>
    fashionSizeSystem(sizes),
  );
  const availableSizes: AvailableSize[] =
    kind === "sneakers"
      ? SNEAKER_SIZES.map((size) => ({
          canonical: size,
          display: size.replace("EU ", ""),
        }))
      : (fashionSystem === "waist"
          ? WAIST_SIZES
          : fashionSystem === "shirtCollar"
            ? MEN_SHIRT_COLLAR_SIZES
            : fashionSystem === "ukDress"
              ? UK_DRESS_SIZES
              : fashionSystem === "menSuit"
                ? MEN_SUIT_SIZES
                : LETTER_SIZES
        ).map((size) => ({ canonical: size, display: apparelSizeLabel(size) }));
  const selected = new Set(sizes);
  // Ticked sizes of the current type; leftovers from another area don't count.
  const sizeTypeLocked = availableSizes.some(({ canonical }) =>
    selected.has(canonical),
  );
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
          : fashionSystem === "waist"
            ? t("merchant.productSizesField.availableWaistSizes")
            : fashionSystem === "shirtCollar"
              ? t("merchant.productSizesField.availableCollarSizes")
              : fashionSystem === "ukDress"
                ? t("merchant.productSizesField.availableUkDressSizes")
                : fashionSystem === "menSuit"
                  ? t("merchant.productSizesField.availableSuitSizes")
                  : t("merchant.productSizesField.availableSizes")}
      </legend>
      {kind === "fashion" && (
        <FashionSizeTypeSelect
          value={fashionSystem}
          locked={sizeTypeLocked}
          onChange={setFashionSystem}
        />
      )}
      <ProductSizeOptions
        availableSizes={availableSizes}
        selected={selected}
        sizeInventory={sizeInventory}
        kind={kind}
        onToggle={toggleSize}
        onQuantityChange={updateSizeQuantity}
      />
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

function ProductSizeOptions({
  availableSizes,
  selected,
  sizeInventory,
  kind,
  onToggle,
  onQuantityChange,
}: {
  availableSizes: AvailableSize[];
  selected: Set<string>;
  sizeInventory?: Record<string, number> | null;
  kind: ProductSizesKind;
  onToggle: (size: string, checked: boolean) => void;
  onQuantityChange: (size: string, quantity: number) => void;
}) {
  const { t } = useTranslation();
  return (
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
                (sizeInventory?.[canonical] ?? (kind === "fashion" ? 100 : 0)) >
                  0
              }
              onChange={(event) => onToggle(canonical, event.target.checked)}
            />
            <span>{display}</span>
          </label>
          {selected.has(canonical) && (
            <input
              aria-label={t(
                kind === "sneakers"
                  ? "merchant.productSizesField.quantityForShoeSize"
                  : "merchant.productSizesField.quantityForSize",
                { size: display },
              )}
              type="number"
              min={0}
              step={1}
              value={
                sizeInventory?.[canonical] ?? (kind === "fashion" ? 100 : 0)
              }
              onChange={(event) =>
                onQuantityChange(canonical, Number(event.target.value) || 0)
              }
            />
          )}
        </div>
      ))}
    </div>
  );
}

// The listing's size system is locked while any selected size has stock.
function FashionSizeTypeSelect({
  value,
  locked,
  onChange,
}: {
  value: FashionSizeSystem;
  locked: boolean;
  onChange: (system: FashionSizeSystem) => void;
}) {
  const { t } = useTranslation();
  return (
    <label className="productSizesField__system">
      <span>{t("merchant.productSizesField.sizeType")}</span>
      <select
        value={value}
        disabled={locked}
        onChange={(event) => onChange(event.target.value as FashionSizeSystem)}
      >
        <option value="letter">
          {t("merchant.productSizesField.letterSizes")}
        </option>
        <option value="waist">
          {t("merchant.productSizesField.waistSizes")}
        </option>
        <option value="shirtCollar">
          {t("merchant.productSizesField.menShirtCollarSizes")}
        </option>
        <option value="ukDress">
          {t("merchant.productSizesField.ukDressSizes")}
        </option>
        <option value="menSuit">
          {t("merchant.productSizesField.menSuitSizes")}
        </option>
      </select>
      {locked && (
        <small>{t("merchant.productSizesField.sizeTypeLocked")}</small>
      )}
    </label>
  );
}
