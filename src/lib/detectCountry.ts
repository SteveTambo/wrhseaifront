import { config } from "../config";
import i18n from "../i18n";
import { localStore } from "./safeStorage";

const CACHE_KEY = "wrhse_country";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const FALLBACK_COUNTRY = "ke";

interface CachedCountry {
  country: string;
  at: number;
}

interface EarlyCountry {
  country: string;
  cacheable: boolean;
}

declare global {
  interface Window {
    __WRHSE_EARLY_COUNTRY_PROMISE__?: Promise<EarlyCountry>;
  }
}

let inFlight: Promise<string> | null = null;

function isCachedCountry(value: unknown): value is CachedCountry {
  if (typeof value !== "object" || value === null) return false;
  if (!("country" in value) || !("at" in value)) return false;
  return (
    typeof value.country === "string" &&
    /^[a-z]{2}$/.test(value.country) &&
    typeof value.at === "number" &&
    Number.isFinite(value.at) &&
    Date.now() >= value.at &&
    Date.now() - value.at < CACHE_TTL_MS
  );
}

// A cached result lets callers start their first request without awaiting a
// tick, while concurrent cache misses share the same network request.
export function cachedCountry(): string | undefined {
  try {
    const cached: unknown = JSON.parse(
      localStore.get(CACHE_KEY, "null") ?? "null",
    );
    return isCachedCountry(cached) ? cached.country : undefined;
  } catch {
    return undefined;
  }
}

function countryCodeFromResponse(value: unknown): string | undefined {
  if (
    typeof value !== "object" ||
    value === null ||
    !("country_code" in value)
  ) {
    return undefined;
  }
  return typeof value.country_code === "string" &&
    /^[a-z]{2}$/i.test(value.country_code)
    ? value.country_code.toLowerCase()
    : undefined;
}

export async function detectCountry(): Promise<string> {
  const known = cachedCountry();
  if (known) return known;
  if (typeof window === "undefined") return FALLBACK_COUNTRY;
  if (inFlight) return inFlight;

  const earlyCountry = window.__WRHSE_EARLY_COUNTRY_PROMISE__;
  if (earlyCountry) {
    inFlight = earlyCountry
      .then(({ country, cacheable }) => {
        if (!/^[a-z]{2}$/i.test(country)) {
          throw new Error(i18n.t("ui.detectCountry.unknownCountry"));
        }
        const normalized = country.toLowerCase();
        if (cacheable) {
          localStore.set(
            CACHE_KEY,
            JSON.stringify({ country: normalized, at: Date.now() }),
          );
        }
        return normalized;
      })
      .catch(() => FALLBACK_COUNTRY)
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  }

  inFlight = (async () => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const controller = new AbortController();
      timeout = setTimeout(() => controller.abort(), 4000);
      const response = await fetch(
        new URL("/api/country", config.publicSiteUrl || window.location.origin),
        { signal: controller.signal },
      );
      clearTimeout(timeout);
      timeout = undefined;
      if (!response.ok) {
        throw new Error(`Country endpoint responded ${response.status}`);
      }

      const country = countryCodeFromResponse(await response.json());
      if (!country) throw new Error(i18n.t("ui.detectCountry.unknownCountry"));

      localStore.set(CACHE_KEY, JSON.stringify({ country, at: Date.now() }));
      return country;
    } catch {
      // Country detection is cosmetic; failures are not cached.
      return FALLBACK_COUNTRY;
    } finally {
      if (timeout) clearTimeout(timeout);
      inFlight = null;
    }
  })();

  return inFlight;
}
