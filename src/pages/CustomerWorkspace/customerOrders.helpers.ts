export type BuyerOrderItem = {
  productId?: number | string;
  title?: string;
  type?: string;
  size?: string;
  quantity?: number | string;
  unitPriceUsdc?: number | string;
  amountUsdc?: number | string;
  productImage?: string | null;
  productHref?: string | null;
};

export type OrderDisplayProduct = {
  key: string;
  productId: number | null;
  lookupDetails: boolean;
  title: string;
  image: string | null;
  href: string | null;
  size?: string;
};

export type BuyerDeliveryLocation = {
  address: string | null;
  city: string | null;
  province: string | null;
  country: string | null;
};

export type BuyerOrder = {
  id: number;
  type: "PURCHASE" | "DONATION";
  items: unknown;
  totalAmount: string | number | null;
  paymentMethod: string | null;
  paymentChain: string;
  txSignature: string | null;
  storeName: string | null;
  deliveryLocation: BuyerDeliveryLocation | null;
  status: "PLACED" | "DELIVERED";
  createdAt: string;
  deliveredAt: string | null;
  tickets: Array<{ id: string }>;
};

export type BuyerPage<T> = {
  data: T[];
  page: number;
  pageSize: number;
  totalCount: number;
};

export type BuyerOrderProductDetails = {
  image: string | null;
  href: string;
  storeName: string | null;
};

export const PAGE_SIZE = 20;

export function errorMessage(error: unknown) {
  if (typeof error !== "object" || error === null) return null;
  const response = "response" in error ? error.response : null;
  if (typeof response === "object" && response !== null && "data" in response) {
    const data = response.data;
    if (
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
    )
      return data.message;
  }
  return error instanceof Error ? error.message : null;
}

export function errorStatus(error: unknown) {
  if (typeof error !== "object" || error === null || !("response" in error))
    return null;
  const response = error.response;
  return typeof response === "object" &&
    response !== null &&
    "status" in response &&
    typeof response.status === "number"
    ? response.status
    : null;
}

export function formatAmount(value: BuyerOrder["totalAmount"]) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `${amount.toFixed(2)} USDC` : "—";
}

export function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

export function formatDeliveryLocation(location: BuyerDeliveryLocation | null) {
  if (!location) return null;
  const parts = [
    location.address,
    location.city,
    location.province,
    location.country,
  ]
    .map((part) => part?.trim() || "")
    .filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

export function orderDisplayProducts(items: unknown): OrderDisplayProduct[] {
  if (!Array.isArray(items)) return [];
  return items.flatMap((value, index) => {
    if (typeof value !== "object" || value === null || Array.isArray(value))
      return [];
    const item = value as BuyerOrderItem;
    const title = item.title?.trim();
    if (!title) return [];
    const rawProductId = Number(item.productId);
    const productId =
      Number.isSafeInteger(rawProductId) && rawProductId > 0
        ? rawProductId
        : null;
    const href =
      typeof item.productHref === "string" &&
      /^\/product\/\d+$/.test(item.productHref)
        ? item.productHref
        : null;
    return [
      {
        key: `${item.productId ?? title}-${index}`,
        productId,
        lookupDetails:
          productId !== null && !Object.hasOwn(item, "productHref"),
        title,
        image: item.productImage?.trim() || null,
        href,
        ...(item.size?.trim() ? { size: item.size.trim() } : {}),
      },
    ];
  });
}

export function receiptItems(items: unknown, fallbackTitle: string) {
  if (!Array.isArray(items)) return [];
  return items.flatMap((value) => {
    if (typeof value !== "object" || value === null) return [];
    const item = value as BuyerOrderItem;
    const title =
      item.title?.trim() || (item.type === "donation" ? fallbackTitle : "");
    const quantity = Number(
      item.quantity ?? (item.type === "donation" ? 1 : NaN),
    );
    const unitPriceUsdc = Number(item.unitPriceUsdc ?? item.amountUsdc);
    if (
      !title ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !Number.isFinite(unitPriceUsdc) ||
      unitPriceUsdc < 0
    )
      return [];
    return [
      {
        title,
        ...(item.size ? { size: item.size } : {}),
        quantity,
        unitPriceUsdc,
      },
    ];
  });
}
