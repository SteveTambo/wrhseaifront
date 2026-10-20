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

export type StatusIncident = z.infer<typeof incidentSchema>;
export type StatusResponse = z.infer<typeof statusResponseSchema>;
export type ServiceState = StatusResponse["ivana"]["state"];

export async function fetchStatus({
  signal,
}: { signal?: AbortSignal } = {}): Promise<StatusResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const forward = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener("abort", forward, { once: true });
  try {
    const response = await fetch(`${config.apiUrl}/status`, {
      method: "GET",
      credentials: "omit",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok)
      throw new Error(`Status request failed (${response.status})`);
    const parsed = statusResponseSchema.parse(await response.json());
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
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forward);
  }
}
