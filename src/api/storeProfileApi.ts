import { z } from "zod";
import { http as client } from "./httpClient";
import { alreadyPaidIntentId } from "./feeIntent";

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
    shareToken: z.string().nullable().optional(),
    area: areaReferenceSchema.nullable().optional(),
    areas: z.array(areaReferenceSchema).optional(),
    status: z.string().nullable().optional(),
    reviewedAt: nullableString,
    reviewNote: nullableString,
    shippingScope: z.string().optional(),
    country: nullableString,
    locationCountry: nullableString,
    locationCity: nullableString,
    locationRegion: nullableString,
    isPublic: z.boolean().optional(),
    // The annual public-store fee: when the paid year ends, and when an
    // unpaid one made the store private.
    publicationFeePaidUntil: nullableString,
    publicationLapsedAt: nullableString,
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
