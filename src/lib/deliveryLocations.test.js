import { beforeEach, describe, it, expect, vi } from "vitest";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
  getStatesOfCountry,
  getCitiesOfState,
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

async function freshLocations() {
  vi.resetModules();
  return import("./deliveryLocations");
}

describe("deliveryLocations — states and cities (on-demand country JSON)", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("loads the same country once and caches the result", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          states: [{ name: "Nairobi", isoCode: "110", cities: ["Nairobi"] }],
        }),
      }),
    );
    const { loadDeliveryLocations } = await freshLocations();
    const [first, second] = await Promise.all([
      loadDeliveryLocations("KE"),
      loadDeliveryLocations("KE"),
    ]);
    expect(first).toBe(second);
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/delivery-locations\/ke\.json$/),
    );
  });

  it("returns states stripped of their cities", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          states: [{ name: "Dubai", isoCode: "DU", cities: ["Dubai"] }],
        }),
      }),
    );
    const { loadDeliveryLocations } = await freshLocations();
    const data = await loadDeliveryLocations("AE");
    const states = getStatesOfCountry(data);
    expect(states.length).toBeGreaterThan(0);
    expect(states[0]).toHaveProperty("name");
    expect(states[0]).toHaveProperty("isoCode");
    expect(states[0]).not.toHaveProperty("cities");
  });

  it("returns an empty list for a country with no delivery data", async () => {
    expect(getStatesOfCountry(undefined)).toEqual([]);
  });

  it("returns the cities of one named state", async () => {
    const data = {
      states: [{ name: "Dubai", isoCode: "DU", cities: ["Dubai"] }],
    };
    expect(getCitiesOfState(data, "AE", "DU")).toEqual(["Dubai"]);
  });

  it("returns an empty list for a state that doesn't exist in that country", async () => {
    const data = { states: [] };
    expect(getCitiesOfState(data, "AE", "NOPE")).toEqual([]);
  });

  it("rejects unsupported countries before making a request", async () => {
    const { loadDeliveryLocations } = await freshLocations();
    await expect(loadDeliveryLocations("ZZ")).rejects.toThrow(
      "Unsupported delivery country",
    );
  });
});
