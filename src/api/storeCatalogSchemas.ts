import { z } from "zod";

export const catalogIdentifierSchema = z.union([z.string(), z.number()]);
export const catalogNumberSchema = z.coerce.number().finite();

export const merchantProductSchema = z
  .object({
    id: catalogIdentifierSchema,
    title: z.string().optional(),
    description: z.string().nullable().optional(),
    price: catalogNumberSchema.optional(),
    // Stock is nullable in the database. z.coerce.number() turns null into 0,
    // which made the edit form send expectedQuantity: 0 for a product whose
    // stored stock is null, and the API refused it as STOCK_CHANGED.
    quantity: catalogNumberSchema.nullable().optional(),
    sizes: z.array(z.enum(["S", "M", "L", "XL", "XXL"])).optional(),
    acceptedPaymentMethods: z.array(z.enum(["HBX", "USDC"])).optional(),
    tenantSlug: z.string().optional(),
    categories: z.array(z.record(z.string(), z.unknown())).optional(),
    subCategories: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .loose();

export const merchantCategorySchema = z
  .object({
    id: catalogIdentifierSchema,
    title: z.string().optional(),
    areaId: catalogIdentifierSchema.nullable().optional(),
    img: z.string().nullable().optional(),
  })
  .loose();

export const merchantSubCategorySchema = z
  .object({
    id: catalogIdentifierSchema,
    title: z.string().optional(),
    categoryId: catalogIdentifierSchema.nullable().optional(),
  })
  .loose();

export type MerchantProduct = z.infer<typeof merchantProductSchema>;
export type MerchantCategory = z.infer<typeof merchantCategorySchema>;
export type MerchantSubCategory = z.infer<typeof merchantSubCategorySchema>;

export function parseList<T>(data: unknown, schema: z.ZodType<T>): T[] {
  const list = Array.isArray(data)
    ? data
    : Array.isArray((data as { data?: unknown })?.data)
      ? (data as { data: unknown[] }).data
      : Array.isArray((data as { products?: unknown })?.products)
        ? (data as { products: unknown[] }).products
        : Array.isArray((data as { items?: unknown })?.items)
          ? (data as { items: unknown[] }).items
          : [];
  return z.array(schema).parse(list);
}
