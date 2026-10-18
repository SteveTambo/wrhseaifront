import { z } from "zod";
import { makeRequest } from "../makeRequest";

const identifierSchema = z.union([z.string(), z.number()]);
const finiteNumberSchema = z.coerce.number().finite();

export const areaSchema = z
  .object({
    id: identifierSchema,
    slug: z.string().min(1),
    name: z.string().min(1),
    imageUrl: z.string().nullable().optional(),
  })
  .loose();

export const storeSchema = z
  .object({
    id: identifierSchema,
    tenantSlug: z.string().min(1),
    name: z.string().min(1),
    description: z.string().nullable().optional(),
    logoUrl: z.string().nullable().optional(),
    bannerUrl: z.string().nullable().optional(),
    locationCountry: z.string().nullable().optional(),
    locationCity: z.string().nullable().optional(),
    locationRegion: z.string().nullable().optional(),
  })
  .loose();

export const productSchema = z
  .object({
    id: identifierSchema,
    title: z.string().min(1),
    price: finiteNumberSchema,
    quantity: finiteNumberSchema.optional(),
    sizes: z.array(z.enum(["S", "M", "L", "XL", "XXL"])).optional(),
    tenantSlug: z.string().optional(),
    acceptedPaymentMethods: z.array(z.enum(["HBX", "USDC"])).optional(),
  })
  .loose();

const catalogItemSchema = z.record(z.string(), z.unknown());

function payload<T>(value: unknown, schema: z.ZodType<T>): T {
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
  return payload(data.data, storeSchema.nullable());
}

export async function fetchPrivateStore(
  shareToken: string,
  { buyerCountry }: StoreListParams = {},
): Promise<Store | null> {
  const { data } = await makeRequest.get(`/stores/private/${shareToken}`, {
    params: { buyerCountry },
  });
  return payload(data.data, storeSchema.nullable());
}

export async function fetchProducts(
  params: MarketplaceParams = {},
): Promise<Product[]> {
  const { data } = await makeRequest.get("/products", { params });
  return payload(data.data, z.array(productSchema));
}

// Prisma Decimals arrive as strings; a missing price stays null rather than
// becoming 0, which would read as free.
const nullablePriceSchema = z.preprocess(
  (value) => (value === null || value === undefined ? null : Number(value)),
  z.number().finite().nullable(),
);

export const productSearchResultSchema = z
  .object({
    id: identifierSchema,
    title: z.string().nullable(),
    price: nullablePriceSchema,
    img: z.string().nullable().optional(),
  })
  .loose();

export type ProductSearchResult = z.infer<typeof productSearchResultSchema>;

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
