import { describe, it, expect } from "vitest";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
  getStatesOfCountry,
  getCitiesOfState,
  loadDeliveryLocations,
} from "./deliveryLocations";

describe("deliveryLocations — names (static import, no chunk load)", () => {
  it("lists Kenya among the served countries", () => {
    expect(SUPPORTED_COUNTRIES).toContain("KE");
  });

  it("resolves a known code to its display name", () => {
    expect(getCountryName("KE")).toBe("Kenya");
  });

  it("falls back to the raw code for an unknown country", () => {
    expect(getCountryName("ZZ")).toBe("ZZ");
  });
});

describe("deliveryLocations — states and cities (loaded chunk)", () => {
  it("loads the same dataset object on repeated calls (module-scope cache)", async () => {
    const [first, second] = await Promise.all([
      loadDeliveryLocations(),
      loadDeliveryLocations(),
    ]);
    expect(first).toBe(second);
  });

  it("returns states stripped of their cities", async () => {
    const data = await loadDeliveryLocations();
    const states = getStatesOfCountry(data, "AE");
    expect(states.length).toBeGreaterThan(0);
    expect(states[0]).toHaveProperty("name");
    expect(states[0]).toHaveProperty("isoCode");
    expect(states[0]).not.toHaveProperty("cities");
  });

  it("returns an empty list for a country with no delivery data", async () => {
    const data = await loadDeliveryLocations();
    expect(getStatesOfCountry(data, "ZZ")).toEqual([]);
  });

  it("returns the cities of one named state", async () => {
    const data = await loadDeliveryLocations();
    const [state] = getStatesOfCountry(data, "AE");
    const cities = getCitiesOfState(data, "AE", state.isoCode);
    expect(cities.length).toBeGreaterThan(0);
    expect(typeof cities[0]).toBe("string");
  });

  it("returns an empty list for a state that doesn't exist in that country", async () => {
    const data = await loadDeliveryLocations();
    expect(getCitiesOfState(data, "AE", "NOPE")).toEqual([]);
  });
});
