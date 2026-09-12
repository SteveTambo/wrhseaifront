// Resolves the visitor's current country from their IP — no permission
// prompt (unlike navigator.geolocation), works identically in a plain
// browser tab and inside a Capacitor Android WebView (it's just an HTTPS
// fetch, no native plugin needed). Cached in localStorage so the navbar
// isn't re-hitting a third-party API on every page load, and falls back
// to Kenya (WRHSE/Habix Group's home market — see the footer's "Nairobi
// City, NBO") if the lookup fails or the visitor is offline.
const CACHE_KEY = "wrhse_country";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h — a visitor's country rarely changes mid-session
const FALLBACK_COUNTRY = "ke";

// Navbar, Store, and Area all call detectCountry() independently on
// mount. On a cache miss (cold visit, or the 24h TTL just expired), that
// used to mean two or three simultaneous fetches to ipapi.co for the
// exact same answer. Cached at module scope, same idiom as
// deliveryLocations.js's loadDeliveryLocations, so concurrent callers
// share one in-flight request instead of racing.
let inFlight = null;

export async function detectCountry() {
  if (typeof localStorage !== "undefined") {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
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
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch("https://ipapi.co/json/", { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`ipapi.co responded ${res.status}`);

      const data = await res.json();
      const country = (data.country_code || FALLBACK_COUNTRY).toLowerCase();

      if (typeof localStorage !== "undefined") {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ country, at: Date.now() }));
      }
      return country;
    } catch {

      // Third-party API down/blocked/offline — the flag is cosmetic, never
      // block the navbar on it. Not cached: a transient failure shouldn't
      // pin the fallback country in localStorage for 24h.
      return FALLBACK_COUNTRY;
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}
