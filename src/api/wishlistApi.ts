import { z } from "zod/mini";
import { makeRequest } from "../makeRequest";

const wishlistProductSchema = z.looseObject({
  type: z.enum(["product"]),
  id: z.string().check(z.minLength(1)),
  title: z.string().check(z.minLength(1)),
  storeName: z.string(),
  category: z.string(),
  price: z.number(),
  oldPrice: z.nullable(z.number()),
  image: z.string(),
  imageAlt: z.string(),
  savedAt: z.string().check(z.minLength(1)),
  location: z.string(),
});

const wishlistStoreSchema = z.looseObject({
  type: z.enum(["store"]),
  id: z.string().check(z.minLength(1)),
  tenantSlug: z.string().check(z.minLength(1)),
  name: z.string().check(z.minLength(1)),
  description: z.nullable(z.string()),
  logoUrl: z.nullable(z.string()),
  bannerUrl: z.nullable(z.string()),
  savedAt: z.string().check(z.minLength(1)),
  location: z.string(),
});

const wishlistItemSchema = z.union([
  wishlistProductSchema,
  wishlistStoreSchema,
]);

const wishlistResponseSchema = z.looseObject({
  data: z.array(z.unknown()),
});

export type WishlistProductItem = {
  type: "product";
  id: string;
  title: string;
  storeName: string;
  category: string;
  price: number;
  oldPrice: number | null;
  image: string;
  imageAlt: string;
  savedAt: string;
  location: string;
};
export type WishlistStoreItem = {
  type: "store";
  id: string;
  tenantSlug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  savedAt: string;
  location: string;
};
export type WishlistItem = WishlistProductItem | WishlistStoreItem;
export type WishlistItemType = WishlistItem["type"];
export type WishlistFavorite =
  Omit<WishlistProductItem, "savedAt"> | Omit<WishlistStoreItem, "savedAt">;

export const WISHLIST_QUERY_KEY = ["wishlist"] as const;

async function mockRequest(
  path = "",
  method = "GET",
  body?: Pick<WishlistFavorite, "type" | "id">,
): Promise<unknown> {
  const response = await fetch(`/api/mock/wishlist${path}`, {
    method,
    ...(body && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok)
    throw new Error(`Mock wishlist request failed (${response.status}).`);
  if (response.status === 204) return null;
  return response.json();
}

function parseWishlistResponse(response: unknown): WishlistItem[] {
  const { data } = wishlistResponseSchema.parse(response);
  return data.map((item) => {
    const candidate =
      typeof item === "object" && item !== null && !("type" in item)
        ? { ...item, type: "product" }
        : item;
    return wishlistItemSchema.parse(candidate) as WishlistItem;
  });
}

export async function fetchWishlist(): Promise<WishlistItem[]> {
  const response = import.meta.env.DEV
    ? await mockRequest()
    : (await makeRequest.get("/wishlist")).data;
  return parseWishlistResponse(response);
}

export async function addWishlistItem(
  item: Pick<WishlistFavorite, "type" | "id">,
): Promise<void> {
  if (import.meta.env.DEV) {
    await mockRequest("", "POST", item);
    return;
  }
  await makeRequest.post("/wishlist", item);
}

export async function removeWishlistItem(
  type: WishlistItemType,
  id: string,
): Promise<void> {
  if (import.meta.env.DEV) {
    await mockRequest(`/${type}/${encodeURIComponent(id)}`, "DELETE");
    return;
  }
  await makeRequest.delete(`/wishlist/${type}/${encodeURIComponent(id)}`);
}
