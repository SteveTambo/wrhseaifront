import { z } from "zod/mini";
import { http as client } from "./httpClient";
import { alreadyPaidIntentId } from "./feeIntent";

const identifierSchema = z.union([z.string(), z.number()]);
const nullableString = z.optional(z.nullable(z.string()));
const areaReferenceSchema = z.looseObject({
  id: z.optional(identifierSchema),
  slug: z.optional(z.string()),
  name: z.optional(z.string()),
});

export const storeProfileSchema = z.looseObject({
  id: z.optional(identifierSchema),
  name: z.optional(z.string()),
  description: nullableString,
  logoUrl: nullableString,
  bannerUrl: nullableString,
  tenantSlug: z.optional(z.string()),
  shareToken: z.optional(z.nullable(z.string())),
  area: z.optional(z.nullable(areaReferenceSchema)),
  areas: z.optional(z.array(areaReferenceSchema)),
  status: z.optional(z.nullable(z.string())),
  reviewedAt: nullableString,
  reviewNote: nullableString,
  shippingScope: z.optional(z.string()),
  country: nullableString,
  locationCountry: nullableString,
  locationCity: nullableString,
  locationRegion: nullableString,
  isPublic: z.optional(z.boolean()),
  publicationFeePaidUntil: nullableString,
  publicationLapsedAt: nullableString,
  acceptsDonations: z.optional(z.boolean()),
  donationReason: nullableString,
});

const publicationIntentSchema = z.looseObject({
  intentId: z.string().check(z.trim()).check(z.minLength(1)),
});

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
  locationRegion?: string;
  isPublic?: boolean;
  acceptsDonations?: boolean;
  donationReason?: string;
  publicationFeeIntentId?: string;
  publicationFeeTxSignature?: string;
};

// keepSession: don't sign the user out if the API says their session ended.
// For a page that only uses the profile to add owner controls.
export async function fetchMyStoreProfile({
  keepSession = false,
}: { keepSession?: boolean } = {}): Promise<StoreProfile | null> {
  const { data } = await client.get(
    "/stores/me/mine",
    keepSession ? { keepSessionOnExpiry: true } : undefined,
  );
  return z.nullable(storeProfileSchema).parse(data.data);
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

// Pays for the next year of a store that is still public. A store that has
// already lapsed renews through setMyStoreProfile, by going public again.
export async function renewStorePublication(fee: {
  intentId: string;
  txSignature?: string;
}): Promise<StoreProfile> {
  const { data } = await client.post("/stores/me/publication-renewal", {
    publicationFeeIntentId: fee.intentId,
    publicationFeeTxSignature: fee.txSignature,
  });
  return storeProfileSchema.parse(data.data);
}

// The API keeps one active fee intent per store, so a second tab gets the
// first's back. `replaceIntentId` names the intent a cancelled wallet attempt
// was using, so a QR code can get a fresh one. `alreadyPaid`: the fee landed
// and only needs applying to the store.
export async function createStorePublicationFeeIntent(
  idempotencyKey: string,
  replaceIntentId?: string | null,
): Promise<
  z.infer<typeof publicationIntentSchema> & { alreadyPaid?: boolean }
> {
  try {
    const { data } = await client.post(
      "/webthree/create-store-publication-fee-intent",
      { idempotencyKey, replaceIntentId: replaceIntentId || undefined },
    );
    return publicationIntentSchema.parse(data);
  } catch (error) {
    const paid = alreadyPaidIntentId(error);
    if (paid) return { intentId: paid, alreadyPaid: true };
    throw error;
  }
}
