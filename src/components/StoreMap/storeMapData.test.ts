import { describe, expect, it } from "vitest";
import { boundsForCityGroups, groupStoresByCity } from "./storeMapData";
import type { CityMapPoint } from "./storeMapData";

const stores = [
  {
    id: "1",
    tenantSlug: "older-shop",
    name: "Older Shop",
    locationCity: "Nairobi",
  },
  {
    id: "2",
    tenantSlug: "newer-shop",
    name: "Newer Shop",
    locationCity: "Nairobi",
    locationRegion: "KE-30",
  },
  {
    id: "3",
    tenantSlug: "mombasa-shop",
    name: "Mombasa Shop",
    locationCity: "Mombasa",
  },
];

const cityPoints: CityMapPoint[] = [
  {
    name: "Nairobi",
    regionCode: "KE-30",
    regionName: "Nairobi County",
    latitude: -1.28,
    longitude: 36.82,
  },
  {
    name: "Mombasa",
    regionCode: "KE-02",
    regionName: "Mombasa County",
    latitude: -4.04,
    longitude: 39.67,
  },
];

describe("store map data helpers", () => {
  it("groups legacy and region-tagged stores under one city and sorts stores", () => {
    const groups = groupStoresByCity(stores.slice(0, 2), cityPoints);

    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      key: "nairobi:KE-30",
      name: "Nairobi",
      regionCode: "KE-30",
      regionName: "Nairobi County",
      stores: [{ name: "Newer Shop" }, { name: "Older Shop" }],
      point: { latitude: -1.28, longitude: 36.82 },
    });
  });

  it("sorts city groups and excludes groups without a known map point from bounds", () => {
    const groups = groupStoresByCity(
      [...stores, { ...stores[2], id: "4", locationCity: "Unknown" }],
      cityPoints,
    );

    expect(groups.map(({ name }) => name)).toEqual([
      "Mombasa",
      "Nairobi",
      "Unknown",
    ]);
    expect(boundsForCityGroups(groups)).toEqual({
      minLatitude: -4.12,
      maxLatitude: -1.2,
      minLongitude: 36.74,
      maxLongitude: 39.75,
    });
  });

  it("returns no bounds when no city has a position", () => {
    expect(boundsForCityGroups(groupStoresByCity(stores, []))).toBeNull();
  });
});
