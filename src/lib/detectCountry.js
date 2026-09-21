import { config } from "../config";
const CACHE_KEY = "wrhse_country";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h — a visitor's country rarely changes mid-session
const FALLBACK_COUNTRY = "ke";

// Navbar, Store, and Area all call detectCountry() independently on
// mount. On a cache miss (cold visit, or the 24h TTL just expired), that
// used to mean two or three simultaneous fetches to the Worker for the
// exact same answer. Cached at module scope, same idiom as
// deliveryLocations.js's loadDeliveryLocations, so concurrent callers
// share one in-flight request instead of racing.
let inFlight = null;

export async function detectCountry() {
  if (typeof localStorage !== "undefined") {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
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
      // Corrupt/unexpected cache shape — fall through and re-fetch.
    }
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

      if (typeof localStorage !== "undefined") {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ country, at: Date.now() }),
        );
      }
      return country;
    } catch {
      // Worker unavailable/offline — the flag is cosmetic, never
      // block the navbar on it. Not cached: a transient failure shouldn't
      // pin the fallback country in localStorage for 24h.
      return FALLBACK_COUNTRY;
    } finally {
      clearTimeout(timeout);
      inFlight = null;
    }
  })();

  return inFlight;
}
