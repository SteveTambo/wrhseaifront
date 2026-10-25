import React, { useState } from "react";
import { useTranslation } from "../../i18n";
import {
  availableShoeSizes,
  SHOE_SIZE_SYSTEMS,
  type ShoeSizeSystem,
} from "../../lib/shoeSizes";

export const APPAREL_SIZE_OPTIONS = ["S", "M", "L", "XL", "XXL"] as const;

type ProductSizeSelectProps = {
  sizes: readonly string[];
  value: string;
  onChange: (size: string) => void;
  isSneaker?: boolean;
  isFashion?: boolean;
  shoeSizeSystem?: ShoeSizeSystem;
};

// Fashion listings: the shopper picks one of the merchant's sizes before the
// product can be added to the cart.
export default function ProductSizeSelect({
  sizes,
  value,
  onChange,
  isSneaker = false,
  isFashion = false,
  shoeSizeSystem = "EU",
}: ProductSizeSelectProps) {
  const { t } = useTranslation();
  const availableSizes =
    sizes.length > 0
      ? sizes
      : isFashion && !isSneaker
        ? APPAREL_SIZE_OPTIONS
        : sizes;
  if (availableSizes.length === 0) return null;
  if (isSneaker) {
    return (
      <ShoeSizeSelect
        sizes={availableSizes}
        value={value}
        onChange={onChange}
        initialSystem={shoeSizeSystem}
      />
    );
  }
  return (
    <label className="productSizeSelector">
      <span>{t("product.size")}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required
      >
        <option value="">{t("product.chooseSize")}</option>
        {availableSizes.map((size) => (
          <option key={size} value={size}>
            {size === "XXL" ? "2XL" : size}
          </option>
        ))}
      </select>
    </label>
  );
}

function ShoeSizeSelect({
  sizes,
  value,
  onChange,
  initialSystem,
}: Required<Pick<ProductSizeSelectProps, "sizes" | "value" | "onChange">> & {
  initialSystem: ShoeSizeSystem;
}) {
  const { t } = useTranslation();
  const [system, setSystem] = useState<ShoeSizeSystem>(initialSystem);
  const available = availableShoeSizes(sizes, system);
  const selectedNumber =
    system === "CM"
      ? value.replace(/ cm$/, "")
      : value.replace(`${system} `, "");
  return (
    <div className="productSizeSelector productSizeSelector--shoes">
      <label>
        <span>{t("product.shoeSizeSystem")}</span>
        <select
          value={system}
          onChange={(event) => {
            setSystem(event.target.value as ShoeSizeSystem);
            onChange("");
          }}
        >
          {SHOE_SIZE_SYSTEMS.map((option) => (
            <option key={option} value={option}>
              {t(`product.shoeSizeSystems.${option}`)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{t("product.shoeSize")}</span>
        <select
          value={selectedNumber}
          onChange={(event) =>
            onChange(
              system === "CM"
                ? `${event.target.value} cm`
                : `${system} ${event.target.value}`,
            )
          }
          required
        >
          <option value="">{t("product.chooseShoeSize")}</option>
          {available.map((size) => {
            return (
              <option key={size} value={size}>
                {size}
              </option>
            );
          })}
        </select>
      </label>
    </div>
  );
}
