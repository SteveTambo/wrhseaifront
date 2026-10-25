import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "../../i18n";
import { cachedCountry, detectCountry } from "../../lib/detectCountry";
import {
  availableShoeSizes,
  defaultShoeSizeSystem,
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
};

// Fashion listings: the shopper picks one of the merchant's sizes before the
// product can be added to the cart.
export default function ProductSizeSelect({
  sizes,
  value,
  onChange,
  isSneaker = false,
  isFashion = false,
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
}: Required<Pick<ProductSizeSelectProps, "sizes" | "value" | "onChange">>) {
  const { t } = useTranslation();
  // Listings are stored in EU sizes; the shopper sees their country's system
  // first and can switch. A country detected after first paint only applies
  // until the shopper has picked a system themselves.
  const [system, setSystem] = useState<ShoeSizeSystem>(() =>
    defaultShoeSizeSystem(cachedCountry()),
  );
  const chosenByShopper = useRef(false);
  useEffect(() => {
    if (cachedCountry()) return undefined;
    let cancelled = false;
    detectCountry().then((code) => {
      if (!cancelled && !chosenByShopper.current) {
        setSystem(defaultShoeSizeSystem(code));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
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
            chosenByShopper.current = true;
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
