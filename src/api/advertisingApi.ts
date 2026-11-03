import { z } from "zod/mini";
import { http as client } from "./httpClient";
import { alreadyPaidIntentId } from "./feeIntent";

// Homepage advertising: a merchant's monthly submissions (profile → Advertising)
// and the public carousel the homepage slider reads. The rules live in
// wrhseapi's lib/advertising.ts; the form shows what config returns.

const photoSchema = z.looseObject({
  id: z.string(),
  position: z.number(),
  url: z.string(),
  link: z.optional(z.nullable(z.string())),
  width: z.number(),
  height: z.number(),
  status: z.enum(["PENDING", "ACCEPTED", "REJECTED"]),
  reviewNote: z.optional(z.nullable(z.string())),
  placement: z.optional(
    z.nullable(
      z.looseObject({
        slot: z.number(),
        month: z.string(),
        startsAt: z.string(),
        endsAt: z.string(),
        displayStatus: z.nullable(z.enum(["SCHEDULED", "LIVE", "ENDED"])),
        endedAt: z.optional(z.nullable(z.string())),
      }),
    ),
  ),
});

export const submissionSchema = z.looseObject({
  id: z.string(),
  month: z.string(),
  status: z.enum(["DRAFT", "SUBMITTED", "ACCEPTED", "REJECTED"]),
  createdAt: z.string(),
  submittedAt: z.optional(z.nullable(z.string())),
  reviewedAt: z.optional(z.nullable(z.string())),
  reviewNote: z.optional(z.nullable(z.string())),
  payment: z.optional(
    z.nullable(
      z.looseObject({
        intentId: z.string(),
        txSignature: z.optional(z.nullable(z.string())),
        amountUsdc: z.number(),
        paidAt: z.string(),
      }),
    ),
  ),
  photos: z.array(photoSchema),
});

const configSchema = z.object({
  feeUsdc: z.number(),
  maxPhotos: z.number(),
  image: z.object({
    width: z.number(),
    height: z.number(),
    maxBytes: z.number(),
    formats: z.array(z.string()),
  }),
  months: z.array(
    z.object({
      month: z.string(),
      deadline: z.string(),
      startsAt: z.string(),
      endsAt: z.string(),
    }),
  ),
});

const slidesSchema = z.object({
  slides: z.array(
    z.object({
      slot: z.number(),
      url: z.string(),
      link: z.optional(z.nullable(z.string())),
      storeSlug: z.optional(z.string()),
      storePath: z.optional(z.nullable(z.string())),
      alt: z.optional(z.string()),
    }),
  ),
});

export type AdSubmission = z.infer<typeof submissionSchema>;
export type AdPhoto = z.infer<typeof photoSchema>;
export type AdvertisingConfig = z.infer<typeof configSchema>;
export type CarouselSlide = z.infer<typeof slidesSchema>["slides"][number];

export async function fetchAdvertisingConfig(): Promise<AdvertisingConfig> {
  const { data } = await client.get("/advertising/config");
  return configSchema.parse(data);
}

export async function fetchMyAdSubmissions(): Promise<AdSubmission[]> {
  const { data } = await client.get("/advertising/submissions");
  return z.array(submissionSchema).parse(data.submissions);
}

export async function createAdDraft(input: {
  month: string;
  photos: Array<{ url: string; link?: string | null }>;
  termsAccepted: true;
}): Promise<AdSubmission> {
  const { data } = await client.post("/advertising/submissions", {
    month: input.month,
    photos: input.photos.map(({ url, link }) => ({
      url,
      link: link?.trim() || null,
    })),
    termsAccepted: input.termsAccepted,
  });
  return submissionSchema.parse(data.submission);
}

export async function updateAdPhotoLink(
  submissionId: string,
  photoId: string,
  link: string | null,
): Promise<AdSubmission> {
  const { data } = await client.patch(
    `/advertising/submissions/${encodeURIComponent(submissionId)}/photos/${encodeURIComponent(photoId)}/link`,
    { link },
  );
  return submissionSchema.parse(data.submission);
}

export async function deleteAdDraft(id: string): Promise<void> {
  await client.delete(`/advertising/submissions/${encodeURIComponent(id)}`);
}

// The 5 USDC intent is built by the API: only the draft's id is sent. The API
// keeps one active intent per draft, so a second tab gets the first's back.
// `replaceIntentId` names the intent a cancelled wallet attempt was using, so
// a QR code can get a fresh one. `alreadyPaid`: this draft's payment landed
// and only needs finishing.
export async function createAdvertisingFeeIntent(
  submissionId: string,
  idempotencyKey: string,
  replaceIntentId?: string | null,
): Promise<{ intentId: string; alreadyPaid?: boolean }> {
  try {
    const { data } = await client.post(
      "/webthree/create-advertising-fee-intent",
      {
        submissionId,
        idempotencyKey,
        replaceIntentId: replaceIntentId || undefined,
      },
    );
    return z
      .looseObject({
        intentId: z.string().check(z.trim()).check(z.minLength(1)),
      })
      .parse(data);
  } catch (error) {
    const paid = alreadyPaidIntentId(error);
    if (paid) return { intentId: paid, alreadyPaid: true };
    throw error;
  }
}

export async function submitAdSubmission(
  id: string,
  fee: { intentId: string; txSignature?: string },
): Promise<AdSubmission> {
  const { data } = await client.post(
    `/advertising/submissions/${encodeURIComponent(id)}/submit`,
    fee,
  );
  return submissionSchema.parse(data.submission);
}

// Public, no login: what the homepage carousel shows now. By default it never
// throws; an empty list keeps the default photos. With `throwOnFailure` a
// failed request rejects instead, so a caller that remembers the answer can
// tell "no ads are live" from "could not ask".
export async function fetchCarouselSlides({
  throwOnFailure = false,
}: { throwOnFailure?: boolean } = {}): Promise<CarouselSlide[]> {
  try {
    const { data } = await client.get("/advertising/carousel", {
      keepSessionOnExpiry: true,
    });
    return slidesSchema.parse(data).slides;
  } catch (error) {
    if (throwOnFailure) throw error;
    return [];
  }
}
