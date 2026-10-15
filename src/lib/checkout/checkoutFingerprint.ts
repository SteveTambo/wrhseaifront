export type CheckoutFingerprintProduct = {
  id: number | string;
  title: string;
  quantity: number;
  price: number | string;
  seatIds?: string[] | null;
};

export type CheckoutFingerprintCustomer = Record<string, unknown>;
export type CheckoutPaymentMethod = "USDC" | "HBX";

export const cents = (amount: number | string): number =>
  Math.round(Number(amount) * 100);

export const checkoutFingerprint = (
  products: CheckoutFingerprintProduct[],
  customer: CheckoutFingerprintCustomer,
  country: string | undefined,
  paymentMethod: CheckoutPaymentMethod,
  walletAddress?: string | null,
): string =>
  JSON.stringify({
    items: products
      .map(({ id, title, quantity, price, seatIds }) => ({
        id: String(id),
        title,
        quantity,
        price: cents(price),
        ...(seatIds?.length ? { seatIds: [...seatIds].sort() } : {}),
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    customer: { ...customer, country },
    paymentMethod,
    walletAddress: walletAddress ?? null,
  });
