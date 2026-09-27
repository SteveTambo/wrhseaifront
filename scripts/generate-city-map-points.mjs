import { readFile, mkdir, writeFile } from "node:fs/promises";
import { City } from "country-state-city";

const countries = Object.keys(
  JSON.parse(
    await readFile(
      new URL("../src/lib/deliveryCountries.json", import.meta.url),
      "utf8",
    ),
  ),
);
const sourceDir = new URL("../public/delivery-locations/", import.meta.url);
const outputDir = new URL("../public/city-map-points/", import.meta.url);
await mkdir(outputDir, { recursive: true });

const normalize = (value) =>
  String(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "");

let totalPoints = 0;
for (const countryCode of countries) {
  const delivery = JSON.parse(
    await readFile(
      new URL(`${countryCode.toLowerCase()}.json`, sourceDir),
      "utf8",
    ),
  );
  const offeredCities = new Set(
    delivery.states.flatMap((state) => state.cities || []).map(normalize),
  );
  const pointsByCity = new Map();
  for (const city of City.getCitiesOfCountry(countryCode) || []) {
    const key = normalize(city.name);
    if (!offeredCities.has(key) || pointsByCity.has(key)) continue;
    const latitude = Number(city.latitude);
    const longitude = Number(city.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    pointsByCity.set(key, {
      name: city.name,
      latitude,
      longitude,
    });
  }
  const points = [...pointsByCity.values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  totalPoints += points.length;
  await writeFile(
    new URL(`${countryCode.toLowerCase()}.json`, outputDir),
    `${JSON.stringify(points)}\n`,
  );
  console.log(`${countryCode}: ${points.length} city map points`);
}
console.log(`Generated ${totalPoints} city map points.`);
