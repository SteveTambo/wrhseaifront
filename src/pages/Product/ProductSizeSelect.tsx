import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "../../i18n";
import { cachedCountry, detectCountry } from "../../lib/detectCountry";
import {
  availableShoeSizes,
  defaultShoeSizeSystem,
  SHOE_SIZE_SYSTEMS,
  type ShoeSizeSystem,
} from "../../lib/shoeSizes";
import { apparelSizeLabel } from "../../lib/sizeAvailability";
import { LETTER_SIZES, fashionSizeSystem } from "../../lib/fashionSizes";

export const APPAREL_SIZE_OPTIONS = LETTER_SIZES;

type ProductSizeSelectProps = {
  sizes: readonly string[];
  value: string;
  onChange: (size: string) => void;
  isSneaker?: boolean;
  isFashion?: boolean;
  // Listed sizes with no stock left: shown, but greyed out and not choosable,
  // so shoppers can see the size exists and is sold out.
  soldOut?: ReadonlySet<string>;
};

const NONE_SOLD_OUT: ReadonlySet<string> = new Set();

function SoldOutNote({ labels }: { labels: string[] }) {
  const { t } = useTranslation();
  if (!labels.length) return null;
  return (
    <p className="productSizeSoldOut" role="note">
      {t("product.sizesSoldOut", { sizes: labels.join(", ") })}
    </p>
  );
}

// Fashion listings: the shopper picks one of the merchant's sizes before the
// product can be added to the cart.
export default function ProductSizeSelect({
  sizes,
  value,
  onChange,
  isSneaker = false,
  isFashion = false,
  soldOut = NONE_SOLD_OUT,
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
        soldOut={soldOut}
      />
    );
  }
  const sizeSystem = fashionSizeSystem(availableSizes);
  const sizeLabel =
    sizeSystem === "waist"
      ? t("product.waistSize")
      : sizeSystem === "shirtCollar"
        ? t("product.shirtCollarSize")
        : sizeSystem === "ukDress"
          ? t("product.ukDressSize")
          : sizeSystem === "menSuit"
            ? t("product.menSuitSize")
            : t("product.size");
  return (
    <div className="productSizeSelector">
      <label>
        <span>{sizeLabel}</span>
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
        >
          <option value="">{t("product.chooseSize")}</option>
          {availableSizes.map((size) => (
            <option key={size} value={size} disabled={soldOut.has(size)}>
              {soldOut.has(size)
                ? `${apparelSizeLabel(size)} · ${t("product.sizeSoldOut")}`
                : apparelSizeLabel(size)}
            </option>
          ))}
        </select>
      </label>
      <SoldOutNote
        labels={availableSizes
          .filter((size) => soldOut.has(size))
          .map(apparelSizeLabel)}
      />
    </div>
  );
}

function ShoeSizeSelect({
  sizes,
  value,
  onChange,
  soldOut,
}: Required<
  Pick<ProductSizeSelectProps, "sizes" | "value" | "onChange" | "soldOut">
>) {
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
  // The same sold-out EU sizes, in the shopper's system.
  const soldOutHere = new Set(availableShoeSizes([...soldOut], system));
  const label = (size: string) => (system === "CM" ? `${size} cm` : size);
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
          {available.map((size) => (
            <option key={size} value={size} disabled={soldOutHere.has(size)}>
              {soldOutHere.has(size)
                ? `${size} · ${t("product.sizeSoldOut")}`
                : size}
            </option>
          ))}
        </select>
      </label>
      <SoldOutNote
        labels={available.filter((size) => soldOutHere.has(size)).map(label)}
      />
    </div>
  );
}
