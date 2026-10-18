export type CheckoutFingerprintProduct = {
  id: number | string;
  title: string;
  quantity: number;
  price: number | string;
  seatIds?: string[] | null;
  size?: string | null;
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
      .map(({ id, title, quantity, price, seatIds, size }) => ({
        id: String(id),
        title,
        quantity,
        price: cents(price),
        ...(size ? { size } : {}),
        ...(seatIds?.length ? { seatIds: [...seatIds].sort() } : {}),
      }))
      .sort((a, b) =>
        `${a.id}:${a.size ?? ""}`.localeCompare(`${b.id}:${b.size ?? ""}`),
      ),
    customer: { ...customer, country },
    paymentMethod,
    walletAddress: walletAddress ?? null,
  });
