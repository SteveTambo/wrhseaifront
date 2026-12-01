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
  groupId: z.optional(z.nullable(z.string())),
  quantity: z.optional(z.number()),
  availability: z.optional(z.enum(["IN_STOCK", "OUT_OF_STOCK"])),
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
  areaName: z.optional(z.nullable(z.string())),
});

const wishlistItemSchema = z.union([
  wishlistProductSchema,
  wishlistStoreSchema,
]);

const wishlistProductGroupSchema = z.looseObject({
  id: z.string().check(z.minLength(1)),
  name: z.string().check(z.minLength(1)),
});

const wishlistProductGroupResponseSchema = z.looseObject({
  data: wishlistProductGroupSchema,
});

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
  groupId: string | null;
  quantity?: number;
  availability?: "IN_STOCK" | "OUT_OF_STOCK";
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
  areaName: string | null;
};
export type WishlistProductGroup = {
  id: string;
  name: string;
};
export type WishlistItem = WishlistProductItem | WishlistStoreItem;
export type WishlistItemType = WishlistItem["type"];
export type WishlistFavorite =
  | Omit<WishlistProductItem, "savedAt" | "groupId">
  | (Omit<WishlistStoreItem, "savedAt" | "areaName"> & {
      areaName?: string | null;
    });

export const WISHLIST_QUERY_KEY = ["wishlist"] as const;
export const WISHLIST_GROUPS_QUERY_KEY = ["wishlist", "groups"] as const;

async function mockRequest(
  path = "",
  method = "GET",
  body?: unknown,
): Promise<unknown> {
  const response = await fetch(`/api/mock/wishlist${path}`, {
    method,
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok)
    throw new Error(`Mock wishlist request failed (${response.status}).`);
  if (response.status === 204) return null;
  return response.json();
}

function parseWishlistGroups(response: unknown): WishlistProductGroup[] {
  const { data } = wishlistResponseSchema.parse(response);
  return data.map((group) => wishlistProductGroupSchema.parse(group));
}

function parseWishlistResponse(response: unknown): WishlistItem[] {
  const { data } = wishlistResponseSchema.parse(response);
  return data.map((item) => {
    const candidate =
      typeof item === "object" &&
      item !== null &&
      !Array.isArray(item) &&
      !("type" in item)
        ? { ...Object.fromEntries(Object.entries(item)), type: "product" }
        : item;
    const parsed = wishlistItemSchema.parse(candidate) as WishlistItem;
    return parsed.type === "product"
      ? { ...parsed, groupId: parsed.groupId ?? null }
      : { ...parsed, areaName: parsed.areaName ?? null };
  });
}

export async function fetchWishlist(): Promise<WishlistItem[]> {
  const response = import.meta.env.DEV
    ? await mockRequest()
    : (await makeRequest.get("/wishlist")).data;
  return parseWishlistResponse(response);
}

export async function fetchWishlistProductGroups(): Promise<
  WishlistProductGroup[]
> {
  const response = import.meta.env.DEV
    ? await mockRequest("/groups")
    : (await makeRequest.get("/wishlist/groups")).data;
  return parseWishlistGroups(response);
}

export async function createWishlistProductGroup(
  name: string,
): Promise<WishlistProductGroup> {
  const body = { name };
  const response = import.meta.env.DEV
    ? await mockRequest("/groups", "POST", body)
    : (await makeRequest.post("/wishlist/groups", body)).data;
  const { data } = wishlistProductGroupResponseSchema.parse(response);
  return wishlistProductGroupSchema.parse(data);
}

export async function assignWishlistProductGroup(
  productId: string,
  groupId: string,
): Promise<void> {
  const path = `/product/${encodeURIComponent(productId)}/group`;
  if (import.meta.env.DEV) {
    await mockRequest(path, "PATCH", { groupId });
    return;
  }
  await makeRequest.patch(`/wishlist${path}`, { groupId });
}

export async function addWishlistItem(item: WishlistFavorite): Promise<void> {
  if (import.meta.env.DEV) {
    await mockRequest("", "POST", item);
    return;
  }
  await makeRequest.post("/wishlist", { type: item.type, id: item.id });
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
