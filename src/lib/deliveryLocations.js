// deliveryLocations.js
//
// Province/city data for checkout's delivery-details step — scoped to only
// the countries WRHSE actually serves (the same markets as Cradle: UAE,
// Kenya, US, South Africa, Nigeria), not the full country-state-city
// dataset (8.5MB of every country on Earth down to city level, for a
// storefront that ships to five of them). deliveryLocationsData.json was
// generated once from that package (see git history for the generator
// script) and checked in as a plain ~275KB static file — small enough to
// import directly, no lazy-loading needed.
//
// Regenerating: if the served-countries list ever changes, re-run the
// generator against country-state-city (add it back as a devDependency)
// rather than hand-editing the JSON.
import data from "./deliveryLocationsData.json";

// ["AE", "KE", "US", "ZA", "NG"]
export const SUPPORTED_COUNTRIES = Object.keys(data);

export function getCountryName(code) {
  return data[code]?.name || code;
}

// [{ name, isoCode }] — cities intentionally stripped here; use
// getCitiesOfState for those once a specific state is picked.
export function getStatesOfCountry(countryCode) {
  return (data[countryCode]?.states || []).map(({ name, isoCode }) => ({ name, isoCode }));
}

// string[] — plain city names, scoped to one state within one country.
export function getCitiesOfState(countryCode, stateIsoCode) {
  const state = data[countryCode]?.states.find((s) => s.isoCode === stateIsoCode);
  return state?.cities || [];
}
