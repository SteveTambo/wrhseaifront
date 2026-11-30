import { z } from "zod/mini";
import { config } from "../config";

// GET /status: public, no auth, no cookies. A status page must say what is
// wrong, so this skips the shared axios client: its GET retry would hold a
// failing request for up to 90 seconds and raise the "server waking" notice,
// and it sends the session cookie.

const REQUEST_TIMEOUT_MS = 8000;
const MAX_INCIDENTS = 20;

const severitySchema = z.enum(["degraded", "outage"]);
const codeSchema = z.string().check(z.regex(/^[A-Z][A-Z0-9_]{0,63}$/));

// Only these fields are ever kept; anything else the API sends is dropped.
const incidentSchema = z.object({
  code: codeSchema,
  severity: severitySchema,
  message: z.string().check(z.maxLength(500)),
  since: z.string(),
  count: z.number().check(z.int(), z.nonnegative()),
  resolvedAt: z.optional(z.nullable(z.string())),
});

const incidentsSchema = z.array(incidentSchema);

const statusResponseSchema = z.object({
  generatedAt: z.string(),
  wrhse: z.object({
    state: z.enum(["operational", "degraded", "outage"]),
    incidents: incidentsSchema,
  }),
  ivana: z.object({
    state: z.enum(["operational", "degraded", "outage", "unknown"]),
    incidents: incidentsSchema,
  }),
});

const priceTrendsResponseSchema = z.object({
  generatedAt: z.string(),
  currency: z.literal("USDC"),
  areas: z.array(
    z.object({
      id: z.number().check(z.int(), z.positive()),
      slug: z.string().check(z.minLength(1)),
      name: z.string().check(z.minLength(1)),
      productCount: z.number().check(z.int(), z.nonnegative()),
      points: z.array(
        z.object({
          date: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)),
          averagePrice: z.number().check(z.nonnegative()),
          productCount: z.number().check(z.int(), z.nonnegative()),
          averageQuantity: z.nullable(z.number().check(z.nonnegative())),
          quantityCount: z.number().check(z.int(), z.nonnegative()),
        }),
      ),
    }),
  ),
});

export type StatusIncident = z.infer<typeof incidentSchema>;
export type StatusResponse = z.infer<typeof statusResponseSchema>;
export type ServiceState = StatusResponse["ivana"]["state"];
export type PriceTrendDays = 7 | 30 | 90 | 365;
export type PriceTrendsResponse = z.infer<typeof priceTrendsResponseSchema>;

async function fetchPublicJson(
  url: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const forward = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener("abort", forward, { once: true });
  try {
    const response = await fetch(url, {
      method: "GET",
      credentials: "omit",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok)
      throw new Error(`Status request failed (${response.status})`);
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forward);
  }
}

const publicStatusUrl = import.meta.env.DEV
  ? "/api/mock/status"
  : `${config.apiUrl}/status`;

export async function fetchStatus({
  signal,
}: { signal?: AbortSignal } = {}): Promise<StatusResponse> {
  const parsed = statusResponseSchema.parse(
    await fetchPublicJson(publicStatusUrl, signal),
  );
  return {
    ...parsed,
    wrhse: {
      ...parsed.wrhse,
      incidents: parsed.wrhse.incidents.slice(0, MAX_INCIDENTS),
    },
    ivana: {
      ...parsed.ivana,
      incidents: parsed.ivana.incidents.slice(0, MAX_INCIDENTS),
    },
  };
}

export async function fetchPriceTrends({
  days = 30,
  signal,
}: {
  days?: PriceTrendDays;
  signal?: AbortSignal;
} = {}): Promise<PriceTrendsResponse> {
  const params = new URLSearchParams({ days: String(days) });
  const url = import.meta.env.DEV
    ? `/api/mock/status/price-trends?${params}`
    : `${config.apiUrl}/status/price-trends?${params}`;
  return priceTrendsResponseSchema.parse(await fetchPublicJson(url, signal));
}
