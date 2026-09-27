import { z } from "zod";
import { http as client } from "./httpClient";

const identifierSchema = z.union([z.string(), z.number()]);
const nullableString = z.string().nullable().optional();
const areaReferenceSchema = z
  .object({
    id: identifierSchema.optional(),
    slug: z.string().optional(),
    name: z.string().optional(),
  })
  .loose();

export const storeProfileSchema = z
  .object({
    id: identifierSchema.optional(),
    name: z.string().optional(),
    description: nullableString,
    logoUrl: nullableString,
    bannerUrl: nullableString,
    tenantSlug: z.string().optional(),
    area: areaReferenceSchema.nullable().optional(),
    areas: z.array(areaReferenceSchema).optional(),
    shippingScope: z.string().optional(),
    country: nullableString,
    locationCountry: nullableString,
    locationCity: nullableString,
    isPublic: z.boolean().optional(),
    acceptsDonations: z.boolean().optional(),
    donationReason: nullableString,
  })
  .loose();

const publicationIntentSchema = z
  .object({
    intentId: z.string().trim().min(1),
  })
  .loose();

export type StoreProfile = z.infer<typeof storeProfileSchema>;
export type StoreProfileInput = {
  name?: string;
  description?: string;
  logoUrl?: string;
  bannerUrl?: string;
  areaSlugs?: string[];
  shippingScope?: string;
  country?: string;
  locationCountry?: string;
  locationCity?: string;
  isPublic?: boolean;
  acceptsDonations?: boolean;
  donationReason?: string;
  publicationFeeIntentId?: string;
  publicationFeeTxSignature?: string;
};

export async function fetchMyStoreProfile(): Promise<StoreProfile | null> {
  const { data } = await client.get("/stores/me/mine");
  return storeProfileSchema.nullable().parse(data.data);
}

export async function setMyStoreProfile(
  input: StoreProfileInput,
): Promise<StoreProfile> {
  const { data } = await client.put("/stores/me", {
    ...input,
    areaSlug: input.areaSlugs?.[0],
  });
  return storeProfileSchema.parse(data.data);
}

export async function createStorePublicationFeeIntent(
  idempotencyKey: string,
): Promise<z.infer<typeof publicationIntentSchema>> {
  const { data } = await client.post(
    "/webthree/create-store-publication-fee-intent",
    { idempotencyKey },
  );
  return publicationIntentSchema.parse(data);
}
