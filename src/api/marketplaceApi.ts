import { z } from "zod/mini";
import { makeRequest } from "../makeRequest";
import { FASHION_SIZES } from "../lib/fashionSizes";

const identifierSchema = z.union([z.string(), z.number()]);
const finiteNumberSchema = z.coerce.number();

export const areaSchema = z.looseObject({
  id: identifierSchema,
  slug: z.string().check(z.minLength(1)),
  name: z.string().check(z.minLength(1)),
  imageUrl: z.optional(z.nullable(z.string())),
});

export const storeSchema = z.looseObject({
  id: identifierSchema,
  tenantSlug: z.string().check(z.minLength(1)),
  name: z.string().check(z.minLength(1)),
  description: z.optional(z.nullable(z.string())),
  logoUrl: z.optional(z.nullable(z.string())),
  bannerUrl: z.optional(z.nullable(z.string())),
  locationCountry: z.optional(z.nullable(z.string())),
  locationCity: z.optional(z.nullable(z.string())),
  locationRegion: z.optional(z.nullable(z.string())),
  shippingScope: z.optional(z.enum(["LOCAL", "GLOBAL"])),
  country: z.optional(z.nullable(z.string())),
  isPublic: z.optional(z.boolean()),
  status: z.optional(z.string()),
});

export const productSchema = z.looseObject({
  id: identifierSchema,
  title: z.string().check(z.minLength(1)),
  description: z.optional(z.nullable(z.string())),
  img: z.optional(z.nullable(z.string())),
  img2: z.optional(z.nullable(z.string())),
  vendor: z.optional(z.nullable(z.string())),
  price: finiteNumberSchema,
  discountPercent: z.optional(finiteNumberSchema),
  quantity: z.optional(finiteNumberSchema),
  sizes: z.optional(
    z.array(
      z.union([
        z.enum(FASHION_SIZES as [string, ...string[]]),
        z.string().check(z.regex(/^EU (?:3[5-9]|4[0-8])$/)),
      ]),
    ),
  ),
  sizeInventory: z.optional(
    z.nullable(z.record(z.string(), finiteNumberSchema)),
  ),
  shoeSizeSystem: z.optional(z.nullable(z.enum(["EU", "UK", "US", "CM"]))),
  tenantSlug: z.optional(z.string()),
  acceptedPaymentMethods: z.optional(z.array(z.enum(["HBX", "USDC"]))),
});

const catalogItemSchema = z.record(z.string(), z.unknown());

function payload<T>(value: unknown, schema: z.ZodMiniType<T>): T {
  return schema.parse(value);
}

export type Area = z.infer<typeof areaSchema>;
export type Store = z.infer<typeof storeSchema>;
export type Product = z.infer<typeof productSchema>;
export type MarketplaceParams = Record<string, unknown>;

export async function fetchAreas(): Promise<Area[]> {
  const { data } = await makeRequest.get("/areas");
  return payload(data.data, z.array(areaSchema));
}

export interface StoreListParams {
  areaSlug?: string;
  buyerCountry?: string;
}

export async function fetchStores({
  areaSlug,
  buyerCountry,
}: StoreListParams = {}): Promise<Store[]> {
  const { data } = await makeRequest.get("/stores", {
    params: { areaSlug, buyerCountry },
  });
  return payload(data.data, z.array(storeSchema));
}

export async function fetchStore(
  tenantSlug: string,
  { buyerCountry }: StoreListParams = {},
): Promise<Store | null> {
  const { data } = await makeRequest.get(`/stores/${tenantSlug}`, {
    params: { buyerCountry },
  });
  return payload(data.data, z.nullable(storeSchema));
}

export async function fetchPrivateStore(
  shareToken: string,
  { buyerCountry }: StoreListParams = {},
): Promise<Store | null> {
  const { data } = await makeRequest.get(`/stores/private/${shareToken}`, {
    params: { buyerCountry },
  });
  return payload(data.data, z.nullable(storeSchema));
}

export async function fetchProducts(
  params: MarketplaceParams = {},
): Promise<Product[]> {
  const { data } = await makeRequest.get("/products", { params });
  return parseProducts(data.data);
}

export function parseProducts(value: unknown): Product[] {
  return payload(value, z.array(productSchema));
}

// Prisma Decimals arrive as strings; a missing price stays null rather than
// becoming 0, which would read as free.
const nullablePriceSchema = z.pipe(
  z.transform((value) =>
    value === null || value === undefined ? null : Number(value),
  ),
  z.nullable(z.number()),
);

export const productSearchResultSchema = z.looseObject({
  id: identifierSchema,
  title: z.nullable(z.string()),
  price: nullablePriceSchema,
  img: z.optional(z.nullable(z.string())),
});

export type ProductSearchResult = z.infer<typeof productSearchResultSchema>;

export const marketplaceInsightsSchema = z.object({
  areas: z.array(
    z.object({
      name: z.string(),
      leaderboard: z.array(z.string()),
      marketShare: z.array(
        z.object({
          name: z.string(),
          band: z.enum(["LEADER", "STRONG", "PRESENT", "EMERGING"]),
        }),
      ),
    }),
  ),
});

export type MarketplaceInsights = z.infer<typeof marketplaceInsightsSchema>;

export async function fetchMarketplaceInsights({
  signal,
}: { signal?: AbortSignal } = {}): Promise<MarketplaceInsights> {
  const { data } = await makeRequest.get("/analytics/marketplace-insights", {
    signal,
  });
  return payload(data.data, marketplaceInsightsSchema);
}

// The navbar search box: fuzzy matches across approved public stores.
// buyerCountry (ISO2) leaves out LOCAL stores in other countries.
export async function searchProducts(
  query: string,
  {
    signal,
    limit = 8,
    buyerCountry,
  }: { signal?: AbortSignal; limit?: number; buyerCountry?: string } = {},
): Promise<ProductSearchResult[]> {
  const { data } = await makeRequest.get("/products/search", {
    params: { q: query, limit, buyerCountry },
    signal,
  });
  return payload(data.data, z.array(productSearchResultSchema));
}

export async function fetchCatalog(
  path: string,
  params: MarketplaceParams = {},
): Promise<Array<Record<string, unknown>>> {
  const { data } = await makeRequest.get(path, { params });
  return payload(data.data, z.array(catalogItemSchema));
}

export async function fetchProduct(
  id: string | number,
  params: MarketplaceParams = {},
): Promise<Product> {
  const { data } = await makeRequest.get(`/products/${id}`, { params });
  return payload(data.data, productSchema);
}
