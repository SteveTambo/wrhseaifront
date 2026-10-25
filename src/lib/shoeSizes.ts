/**
 * Shopper-facing approximations for adult, unisex shoe sizing. Inventory is
 * stored in EU sizes so listings have one stable variant key across systems.
 */
const SHOE_SIZE_CHART = [
  { eu: 35, uk: "2.5", us: "3.5", cm: "22.5" },
  { eu: 36, uk: "3.5", us: "4", cm: "23" },
  { eu: 37, uk: "4", us: "4.5", cm: "23.5" },
  { eu: 38, uk: "5", us: "5.5", cm: "24" },
  { eu: 39, uk: "6", us: "6.5", cm: "24.5" },
  { eu: 40, uk: "6.5", us: "7", cm: "25" },
  { eu: 41, uk: "7.5", us: "8", cm: "26" },
  { eu: 42, uk: "8", us: "8.5", cm: "26.5" },
  { eu: 43, uk: "9", us: "9.5", cm: "27.5" },
  { eu: 44, uk: "9.5", us: "10", cm: "28" },
  { eu: 45, uk: "10.5", us: "11", cm: "29" },
  { eu: 46, uk: "11", us: "12", cm: "29.5" },
  { eu: 47, uk: "12", us: "13", cm: "30.5" },
  { eu: 48, uk: "12.5", us: "13.5", cm: "31" },
] as const;

export const SHOE_SIZE_SYSTEMS = ["EU", "UK", "US", "CM"] as const;
export type ShoeSizeSystem = (typeof SHOE_SIZE_SYSTEMS)[number];

/** The sizing system a shopper in this country (ISO2) expects to see first.
 * Merchants always enter EU sizes; this only picks the display system, and
 * shoppers can switch it. */
export function defaultShoeSizeSystem(country?: string | null): ShoeSizeSystem {
  switch (country?.toUpperCase()) {
    case "US":
    case "CA":
      return "US";
    case "GB":
    case "IE":
      return "UK";
    default:
      return "EU";
  }
}

export function canonicalShoeSize(size: string): string | undefined {
  const match = SHOE_SIZE_CHART.find(
    (entry) =>
      size === `EU ${entry.eu}` ||
      size === `UK ${entry.uk}` ||
      size === `US ${entry.us}` ||
      size === `${entry.cm} cm`,
  );
  return match ? `EU ${match.eu}` : undefined;
}

export function displayShoeSize(
  euSize: string,
  system: ShoeSizeSystem,
): string | undefined {
  const eu = Number(euSize.match(/^EU (\d+)$/)?.[1]);
  const entry = SHOE_SIZE_CHART.find((size) => size.eu === eu);
  if (!entry) return undefined;
  return system === "EU"
    ? String(entry.eu)
    : system === "UK"
      ? entry.uk
      : system === "US"
        ? entry.us
        : entry.cm;
}

const APPAREL_SIZES = ["S", "M", "L", "XL", "XXL"];

/** A size the checkout API accepts on a cart line: apparel, or a shoe size in
 * any display system (the API maps it to the listing's EU size). */
export function isCartSize(size: unknown): size is string {
  return (
    typeof size === "string" &&
    (APPAREL_SIZES.includes(size) || canonicalShoeSize(size) !== undefined)
  );
}

export function availableShoeSizes(
  inventorySizes: readonly string[],
  system: ShoeSizeSystem,
): string[] {
  const availableEu = new Set(
    inventorySizes
      .map((size) => Number(size.match(/^EU (\d+)$/)?.[1]))
      .filter(Number.isFinite),
  );
  return SHOE_SIZE_CHART.filter((entry) => availableEu.has(entry.eu)).map(
    (entry) =>
      system === "EU"
        ? String(entry.eu)
        : system === "UK"
          ? entry.uk
          : system === "US"
            ? entry.us
            : entry.cm,
  );
}
