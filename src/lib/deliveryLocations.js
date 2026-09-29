// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// deliveryLocations.js
//
// Province/city data for checkout's delivery-details step — scoped to only
// the countries WRHSE actually serves, not the full country-state-city
// dataset (8.5MB of every country on Earth). Both JSON files here are
// generated: see scripts/generate-delivery-locations.mjs, which owns the
// served-countries list. Do not hand-edit them.
//
// SPLIT INTO TWO FILES, and the split is the point:
//
//   deliveryCountries.json      ~0.3KB   code -> display name
//   public/delivery-locations/  one JSON document per served country
//
// Only the checkout delivery step needs states and cities. The What is
// WRHSE page, the store profile form's shipping selector and checkout's own
// "we don't deliver there" message need nothing but the names. When those
// lived in one file, all of them parsed ~900KB — inside an Android WebView,
// on every cold start, for a screen most sessions never open.
//
// So the names are imported statically (cheap, always available,
// synchronous — callers didn't change) and the bulk is fetched on demand
// through loadDeliveryLocations(countryCode).
import countries from "./deliveryCountries.json";

// ["AE", "KE", "US", ...] — 21 markets. Order follows the generator's list,
// which is grouped by why each country is served.
export const SUPPORTED_COUNTRIES = Object.keys(countries);

/**
 * @param {string} code
 * @returns {string}
 */
export function getCountryName(code) {
  return /** @type {Record<string, string>} */ (countries)[code] || code;
}

// Cached at module scope, so a buyer who backs out of checkout and returns
// doesn't re-fetch the chunk, and two components mounting at once share one
// in-flight request rather than racing.
/**
 * @typedef {Object} DeliveryState
 * @property {string} name
 * @property {string} isoCode
 * @property {string[]} [cities]
 */

/** @typedef {{states: DeliveryState[]}} DeliveryLocationsData */

/** @type {Map<string, Promise<DeliveryLocationsData>>} */
const dataPromises = new Map();
const cityMapPointPromises = new Map();

/** @param {string} countryCode @returns {Promise<{name: string, latitude: number, longitude: number}[]>} */
export function loadCityMapPoints(countryCode) {
  const code = String(countryCode || "").toUpperCase();
  if (!SUPPORTED_COUNTRIES.includes(code)) {
    return Promise.reject(new Error(`Unsupported map country: ${code}`));
  }
  if (!cityMapPointPromises.has(code)) {
    const base = import.meta.env.BASE_URL || "/";
    const path = `${base.replace(/\/$/, "")}/city-map-points/${code.toLowerCase()}.json`;
    const url = new URL(
      path,
      typeof window === "undefined"
        ? "http://localhost"
        : window.location.origin,
    ).toString();
    const promise = fetch(url)
      .then((response) => {
        if (!response.ok)
          throw new Error(`City map points responded ${response.status}`);
        return response.json();
      })
      .catch((err) => {
        cityMapPointPromises.delete(code);
        throw err;
      });
    cityMapPointPromises.set(code, promise);
  }
  return cityMapPointPromises.get(code);
}

/** @param {string} countryCode @returns {Promise<DeliveryLocationsData>} */
export function loadDeliveryLocations(countryCode) {
  const code = String(countryCode || "").toUpperCase();
  if (!SUPPORTED_COUNTRIES.includes(code)) {
    return Promise.reject(new Error(`Unsupported delivery country: ${code}`));
  }
  if (!dataPromises.has(code)) {
    const base = import.meta.env.BASE_URL || "/";
    const path = `${base.replace(/\/$/, "")}/delivery-locations/${code.toLowerCase()}.json`;
    const url = new URL(
      path,
      typeof window === "undefined"
        ? "http://localhost"
        : window.location.origin,
    ).toString();
    const promise = fetch(url)
      .then((response) => {
        if (!response.ok)
          throw new Error(`Delivery locations responded ${response.status}`);
        return response.json();
      })
      .catch((err) => {
        // A flaky request should not permanently disable location fields.
        dataPromises.delete(code);
        throw err;
      });
    dataPromises.set(code, promise);
  }
  return dataPromises.get(code);
}

// Both take the loaded dataset rather than reaching for module state, so a
// caller cannot accidentally read them before the chunk has arrived and get
// a silently empty list back.
//
// [{ name, isoCode }] — cities intentionally stripped here; use
// getCitiesOfState for those once a specific state is picked.
/**
 * @param {DeliveryLocationsData|null|undefined} data
 * @returns {{name: string, isoCode: string}[]}
 */
export function getStatesOfCountry(data) {
  return (data?.states || []).map(({ name, isoCode }) => ({ name, isoCode }));
}

/**
 * string[] — plain city names, scoped to one state within one country.
 * @param {DeliveryLocationsData|null|undefined} data
 * @param {string} countryCode
 * @param {string} stateIsoCode
 * @returns {string[]}
 */
export function getCitiesOfState(data, countryCode, stateIsoCode) {
  const state = data?.states.find((s) => s.isoCode === stateIsoCode);
  return state?.cities || [];
}
