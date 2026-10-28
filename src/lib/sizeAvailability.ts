/**
 * The listed sizes a shopper can't buy: per-size stock is recorded and has
 * none left (a size missing from the record counts as none, as at checkout).
 * Listings without per-size stock (legacy or non-sized) have none sold out.
 * Shoe sizes are keyed in EU ("EU 42"), apparel by label ("XL").
 */
export function soldOutSizes(
  sizes: readonly string[],
  sizeInventory?: Record<string, unknown> | null,
): Set<string> {
  if (!sizeInventory) return new Set();
  return new Set(sizes.filter((size) => !(Number(sizeInventory[size]) > 0)));
}

/** How an apparel size reads to shoppers. */
export const apparelSizeLabel = (size: string) =>
  size.startsWith("C")
    ? `${size.slice(1)} in`
    : size.startsWith("UK ")
      ? size
      : /^(\d+)[SRL]$/.test(size)
        ? size
        : size === "XXL"
          ? "2XL"
          : size === "XXXL"
            ? "3XL"
            : size;
