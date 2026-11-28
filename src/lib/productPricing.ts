export function discountedProductPrice(
  price: number | string | null | undefined,
  discountPercent: number | string | null | undefined,
): number | null {
  if (price == null || price === "") return null;
  const amount = Number(price);
  const discount = Number(discountPercent ?? 0);
  if (
    !Number.isFinite(amount) ||
    !Number.isInteger(discount) ||
    discount < 0 ||
    discount > 99
  )
    return null;
  return Number(((amount * (100 - discount)) / 100).toFixed(2));
}
