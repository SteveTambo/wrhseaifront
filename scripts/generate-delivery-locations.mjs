// Regenerates public/delivery-locations/<country>.json — the province/city
// data checkout reads on demand for the buyer's detected country.
//
// This exists because the previous version of this dataset was generated
// once, by hand, from a script that was never committed (see the file's own
// comment: "see git history for the generator script" — it isn't there).
// Adding a market then meant reconstructing the generator from the shape of
// the output. Committing it makes the dataset reproducible instead.
//
// Run after changing SERVED_COUNTRIES below:
//
//     node scripts/generate-delivery-locations.mjs
//
// Then mirror the same list into wrhseapi's lib/servedCountries.js. The two
// repos share no package, so that step is manual and is the one thing that
// silently breaks this change — a country the client offers but the API
// doesn't serve fails validation at order time, not at checkout.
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

  // EU under MiCA — harmonised since 2024/25, so these come as a bloc
  // rather than as separate country-by-country judgements.
  "DE", // Germany
  "NL", // Netherlands
  "IE", // Ireland
  "PT", // Portugal
  "ES", // Spain
  "FR", // France
  "CH", // Switzerland (not EU, but the friendliest regime in Europe)

  // The delivery corridor our existing merchants can actually serve. Least
  // glamorous of the additions and probably the highest-converting: sellers
  // are in KE and NG, and these are the buyers they can reach at sane cost.
  "GH", // Ghana
  "UG", // Uganda
  "TZ", // Tanzania
  "RW", // Rwanda

  // Large market, legal framework since 2022.
  "BR", // Brazil
];

// Deliberately NOT included, despite high crypto adoption: TR, ID, VN and
// CN all permit holding crypto but restrict or ban paying for goods with
// it, which is exactly what this marketplace does. IN is legal but taxed at
// 30% + 1% TDS. AR has enormous stablecoin use but import customs that make
// physical goods impractical. Revisit any of these on evidence, not vibes.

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

// Two files on purpose.
//
// Only checkout's delivery step needs states and cities, and that blob is
// ~900KB — but three places need nothing more than "which countries, and
// what are they called": the What is WRHSE page, the store profile form's
// shipping selector, and checkout's own "we don't deliver there" message.
// One combined file meant all three parsed the whole thing on load, inside
// an Android WebView, on every cold start.
//
// So: names here (a couple of KB, imported statically), and one standalone
// JSON document per country. Vite copies public/ unchanged, which keeps the
// 900KB dataset out of JavaScript and lets checkout fetch only one market.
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
