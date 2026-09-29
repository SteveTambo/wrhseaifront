// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { config } from "../config";
import { localStore } from "./safeStorage";
const CACHE_KEY = "wrhse_country";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const FALLBACK_COUNTRY = "ke";

// Navbar, Store and Area all call this on mount, so share one in-flight
// request on a cache miss.
let inFlight = null;

export async function detectCountry() {
  try {
    const cached = JSON.parse(localStore.get(CACHE_KEY, "null"));
    if (
      cached &&
      /^[a-z]{2}$/.test(cached.country) &&
      Number.isFinite(cached.at) &&
      Date.now() >= cached.at &&
      Date.now() - cached.at < CACHE_TTL_MS
    ) {
      return cached.country;
    }
  } catch {
    // Bad cache entry; refetch.
  }

  if (typeof window === "undefined") {
    return FALLBACK_COUNTRY;
  }

  if (inFlight) return inFlight;

  inFlight = (async () => {
    let timeout;
    try {
      const controller = new AbortController();
      timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(
        new URL("/api/country", config.publicSiteUrl || window.location.origin),
        { signal: controller.signal },
      );
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`Country endpoint responded ${res.status}`);

      const data = await res.json();
      if (!/^[a-z]{2}$/i.test(data.country_code || ""))
        throw new Error("Unknown country");
      const country = data.country_code.toLowerCase();

      localStore.set(CACHE_KEY, JSON.stringify({ country, at: Date.now() }));
      return country;
    } catch {
      // The flag is cosmetic, so fall back. Don't cache failures.
      return FALLBACK_COUNTRY;
    } finally {
      clearTimeout(timeout);
      inFlight = null;
    }
  })();

  return inFlight;
}
