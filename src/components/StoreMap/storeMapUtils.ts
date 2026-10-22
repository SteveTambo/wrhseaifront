import type { CityMapPoint, CityPosition, MapBounds } from "./storeMapData";

const normalizeCity = (city: string | null | undefined) =>
  String(city || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .trim()
    .replace(/\s+/g, " ");

const normalizeCityFallback = (city: string | null | undefined) =>
  normalizeCity(city).replace(/[^a-z0-9]+/g, "");

function pointsForCity(
  cityName: string,
  regionCode: string,
  cityPoints: CityMapPoint[],
) {
  const matches = cityPoints.filter((point) => {
    if (regionCode && point.regionCode !== regionCode) return false;
    return normalizeCity(point.name) === normalizeCity(cityName);
  });
  if (matches.length) return matches;
  return cityPoints.filter((point) => {
    if (regionCode && point.regionCode !== regionCode) return false;
    return (
      normalizeCityFallback(point.name) === normalizeCityFallback(cityName)
    );
  });
}

function positionForCity(
  cityName: string,
  regionCode: string,
  cityPoints: CityMapPoint[],
): CityPosition | null {
  const matches = pointsForCity(cityName, regionCode, cityPoints);
  if (matches.length !== 1) return null;
  const city = matches[0];
  const latitude = Number(city.latitude);
  const longitude = Number(city.longitude);
  return Number.isFinite(latitude) && Number.isFinite(longitude)
    ? {
        latitude,
        longitude,
        regionName: city.regionName,
        regionCode: city.regionCode,
      }
    : null;
}

function mapPosition(
  point: CityPosition,
  bounds: MapBounds,
): { left: string; top: string } {
  const horizontalSpan = Math.max(
    bounds.maxLongitude - bounds.minLongitude,
    0.15,
  );
  const verticalSpan = Math.max(bounds.maxLatitude - bounds.minLatitude, 0.15);
  // Pixel clamps keep marker labels inside the canvas on short phone screens.
  const x =
    24 + ((point.longitude - bounds.minLongitude) / horizontalSpan) * 52;
  const y =
    30 + (1 - (point.latitude - bounds.minLatitude) / verticalSpan) * 40;
  return {
    left: `clamp(80px, ${x}%, calc(100% - 80px))`,
    top: `clamp(84px, ${y}%, calc(100% - 104px))`,
  };
}

export { mapPosition, normalizeCity, pointsForCity, positionForCity };
