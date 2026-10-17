import type { Store } from "../../api/marketplaceApi";
import { normalizeCity, pointsForCity, positionForCity } from "./storeMapUtils";

export interface CityMapPoint {
  name: string;
  latitude: number;
  longitude: number;
  regionCode?: string;
  regionName?: string;
}

export interface CityPosition {
  latitude: number;
  longitude: number;
  regionName?: string;
  regionCode?: string;
}

export interface StoreCityGroup {
  name: string;
  regionCode: string;
  regionName: string;
  key: string;
  stores: Store[];
  point: CityPosition | null;
}

export interface MapBounds {
  minLatitude: number;
  maxLatitude: number;
  minLongitude: number;
  maxLongitude: number;
}

export function groupStoresByCity(
  stores: Store[],
  cityPoints: CityMapPoint[],
): StoreCityGroup[] {
  const grouped = new Map<
    string,
    { name: string; regionCode: string; stores: Store[] }
  >();

  stores.forEach((store) => {
    const city = String(store.locationCity || store.city || "").trim();
    if (!city) return;

    const matchingPoints = store.locationRegion
      ? null
      : pointsForCity(city, "", cityPoints);
    const regionCode =
      store.locationRegion ||
      (matchingPoints?.length === 1 ? matchingPoints[0].regionCode || "" : "");
    const key = `${normalizeCity(city)}:${regionCode}`;
    const group = grouped.get(key) || {
      name: city,
      regionCode,
      stores: [] as Store[],
    };
    group.stores.push(store);
    grouped.set(key, group);
  });

  return [...grouped.values()]
    .map(({ name, regionCode, stores: cityStores }) => {
      const point = positionForCity(name, regionCode, cityPoints);
      return {
        name,
        regionCode,
        regionName: point?.regionName || "",
        key: `${normalizeCity(name)}:${regionCode}`,
        stores: cityStores.sort((a, b) => a.name.localeCompare(b.name)),
        point,
      };
    })
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name) ||
        a.regionName.localeCompare(b.regionName),
    );
}

export function boundsForCityGroups(
  cityGroups: StoreCityGroup[],
): MapBounds | null {
  const located = cityGroups.flatMap(({ point }) => (point ? [point] : []));
  if (located.length === 0) return null;

  return {
    minLatitude: Math.min(...located.map(({ latitude }) => latitude)) - 0.08,
    maxLatitude: Math.max(...located.map(({ latitude }) => latitude)) + 0.08,
    minLongitude: Math.min(...located.map(({ longitude }) => longitude)) - 0.08,
    maxLongitude: Math.max(...located.map(({ longitude }) => longitude)) + 0.08,
  };
}
