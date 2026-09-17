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
//   deliveryLocationsData.json  ~900KB   every state and city
//
// Only the checkout delivery step needs states and cities. The What is
// WRHSE page, the store profile form's shipping selector and checkout's own
// "we don't deliver there" message need nothing but the names. When those
// lived in one file, all of them parsed ~900KB — inside an Android WebView,
// on every cold start, for a screen most sessions never open.
//
// So the names are imported statically (cheap, always available,
// synchronous — callers didn't change) and the bulk is fetched on demand
// through loadDeliveryLocations(), the same lazy-import idiom Cart.jsx
// already uses for jsPDF and qrcode.
import countries from "./deliveryCountries.json";

// ["AE", "KE", "US", ...] — 21 markets. Order follows the generator's list,
// which is grouped by why each country is served.
export const SUPPORTED_COUNTRIES = Object.keys(countries);

/**
 * @param {string} code
 * @returns {string}
 */
export function getCountryName(code) {
  return (/** @type {Record<string, string>} */ (countries)[code]) || code;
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

/** @typedef {Object.<string, {states: DeliveryState[]}>} DeliveryLocationsData */

/** @type {Promise<DeliveryLocationsData>|null} */
let dataPromise = null;

/** @returns {Promise<DeliveryLocationsData>} */
export function loadDeliveryLocations() {
  if (!dataPromise) {
    dataPromise = import("./deliveryLocationsData.json")
      .then((mod) => mod.default)
      .catch((err) => {
        // Clear the cache so a later attempt can retry: a chunk that failed
        // on a flaky connection should not permanently disable the province
        // and city fields for the rest of the session.
        dataPromise = null;
        throw err;
      });
  }
  return dataPromise;
}

// Both take the loaded dataset rather than reaching for module state, so a
// caller cannot accidentally read them before the chunk has arrived and get
// a silently empty list back.
//
// [{ name, isoCode }] — cities intentionally stripped here; use
// getCitiesOfState for those once a specific state is picked.
/**
 * @param {DeliveryLocationsData|null|undefined} data
 * @param {string} countryCode
 * @returns {{name: string, isoCode: string}[]}
 */
export function getStatesOfCountry(data, countryCode) {
  return (data?.[countryCode]?.states || []).map(({ name, isoCode }) => ({ name, isoCode }));
}

/**
 * string[] — plain city names, scoped to one state within one country.
 * @param {DeliveryLocationsData|null|undefined} data
 * @param {string} countryCode
 * @param {string} stateIsoCode
 * @returns {string[]}
 */
export function getCitiesOfState(data, countryCode, stateIsoCode) {
  const state = data?.[countryCode]?.states.find((s) => s.isoCode === stateIsoCode);
  return state?.cities || [];
}
