// Regenerates public/delivery-locations/<country>.json, the province and
// city data checkout loads for the buyer's country.
//
// After changing SERVED_COUNTRIES:
//
//     node scripts/generate-delivery-locations.mjs
//
// Then copy the list into wrhseapi's lib/servedCountries.js by hand. If
// they differ, orders from the extra countries fail validation at order
// time.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pkg from "country-state-city";

const { Country, State, City } = pkg;

// The markets WRHSE delivers to. Grouped by why they're here, because the
// reason matters when deciding whether to add or drop one later.
const SERVED_COUNTRIES = [
  // Original five.
  "AE", // United Arab Emirates
  "KE", // Kenya
  "US", // United States
  "ZA", // South Africa
  "NG", // Nigeria

  // Clear regulatory regimes, large English-speaking markets.
  "GB", // United Kingdom
  "CA", // Canada
  "AU", // Australia
  "SG", // Singapore

  // EU under MiCA, harmonised as a bloc.
  "DE", // Germany
  "NL", // Netherlands
  "IE", // Ireland
  "PT", // Portugal
  "ES", // Spain
  "FR", // France
  "CH", // Switzerland (not EU, but the friendliest regime in Europe)

  // Delivery corridor our Kenyan and Nigerian sellers can reach at
  // reasonable cost.
  "GH", // Ghana
  "UG", // Uganda
  "TZ", // Tanzania
  "RW", // Rwanda

  // Large market, legal framework since 2022.
  "BR", // Brazil
];

// Not included despite high crypto use: TR, ID, VN and CN restrict paying
// for goods with crypto; IN taxes it at 30% + 1% TDS; AR customs make
// physical imports impractical. Revisit with evidence.

const data = {};

for (const code of SERVED_COUNTRIES) {
  const country = Country.getCountryByCode(code);
  if (!country) throw new Error(`Unknown country code "${code}".`);

  const states = State.getStatesOfCountry(code).map((state) => ({
    name: state.name,
    isoCode: state.isoCode,
    // Names only. The full city objects carry latitude/longitude and a
    // duplicate country code, none of which checkout uses, and they roughly
    // triple the file for nothing.
    cities: City.getCitiesOfState(code, state.isoCode).map((city) => city.name),
  }));

  data[code] = { name: country.name, states };
}

const libDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "src",
  "lib",
);
const countriesPath = path.join(libDir, "deliveryCountries.json");
const locationsDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "public",
  "delivery-locations",
);

// Two outputs: country names (small, imported statically) and one JSON
// file per country with states and cities (~900KB total, fetched on
// demand). Most screens only need the names.
rmSync(locationsDir, { recursive: true, force: true });
mkdirSync(locationsDir, { recursive: true });
for (const [code, location] of Object.entries(data)) {
  writeFileSync(
    path.join(locationsDir, `${code.toLowerCase()}.json`),
    JSON.stringify({ states: location.states }),
  );
}
writeFileSync(
  countriesPath,
  JSON.stringify(
    Object.fromEntries(SERVED_COUNTRIES.map((code) => [code, data[code].name])),
  ),
);

const totals = Object.entries(data).map(([code, c]) => {
  const cities = c.states.reduce((n, s) => n + s.cities.length, 0);
  return { code, name: c.name, states: c.states.length, cities };
});

console.log(`Wrote ${locationsDir}`);
console.log(`Wrote ${countriesPath}`);
console.log(
  `${totals.length} countries, ` +
    `${totals.reduce((n, t) => n + t.states, 0)} states, ` +
    `${totals.reduce((n, t) => n + t.cities, 0)} cities`,
);
for (const t of totals) {
  console.log(
    `  ${t.code}  ${t.name} — ${t.states} states, ${t.cities} cities`,
  );
}
