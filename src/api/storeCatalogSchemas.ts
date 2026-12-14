import { z } from "zod/mini";
import { FASHION_SIZES } from "../lib/fashionSizes";

export const catalogIdentifierSchema = z.union([z.string(), z.number()]);
export const catalogNumberSchema = z.coerce.number();

export const merchantProductSchema = z.looseObject({
  id: catalogIdentifierSchema,
  title: z.optional(z.string()),
  description: z.optional(z.nullable(z.string())),
  musicLink: z.optional(z.nullable(z.string())),
  locationLink: z.optional(z.nullable(z.string())),
  price: z.optional(catalogNumberSchema),
  discountPercent: z.optional(catalogNumberSchema),
  quantity: z.optional(z.nullable(catalogNumberSchema)),
  sizes: z.optional(
    z.array(
      z.union([
        z.enum(FASHION_SIZES as [string, ...string[]]),
        z.string().check(z.regex(/^EU (?:3[5-9]|4[0-8])$/)),
      ]),
    ),
  ),
  sizeInventory: z.optional(
    z.nullable(z.record(z.string(), catalogNumberSchema)),
  ),
  shoeSizeSystem: z.optional(z.nullable(z.enum(["EU", "UK", "US", "CM"]))),
  acceptedPaymentMethods: z.optional(z.array(z.enum(["HBX", "USDC"]))),
  tenantSlug: z.optional(z.string()),
  categories: z.optional(z.array(z.record(z.string(), z.unknown()))),
  subCategories: z.optional(z.array(z.record(z.string(), z.unknown()))),
});

export const merchantCategorySchema = z.looseObject({
  id: catalogIdentifierSchema,
  title: z.optional(z.string()),
  areaId: z.optional(z.nullable(catalogIdentifierSchema)),
  img: z.optional(z.nullable(z.string())),
});

export const merchantSubCategorySchema = z.looseObject({
  id: catalogIdentifierSchema,
  title: z.optional(z.string()),
  categoryId: z.optional(z.nullable(catalogIdentifierSchema)),
});

export type MerchantProduct = z.infer<typeof merchantProductSchema>;
export type MerchantCategory = z.infer<typeof merchantCategorySchema>;
export type MerchantSubCategory = z.infer<typeof merchantSubCategorySchema>;

export function parseList<T>(data: unknown, schema: z.ZodMiniType<T>): T[] {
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
