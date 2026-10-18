import React from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  screen,
  waitFor,
  waitForElementToBeRemoved,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { UserEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { renderWithQueryClient } from "../../test/renderWithQueryClient";
import type { fetchAreas, fetchStores } from "../../api/marketplaceApi";
import type { detectCountry } from "../../lib/detectCountry";
import type { loadCityMapPoints } from "../../lib/deliveryLocations";

const mocks = vi.hoisted(() => ({
  detectCountry: vi.fn(),
  fetchAreas: vi.fn(),
  fetchStores: vi.fn(),
  loadCityMapPoints: vi.fn(),
}));

vi.mock("../../api/marketplaceApi", () => ({
  fetchAreas: (...args: Parameters<typeof fetchAreas>) =>
    mocks.fetchAreas(...args),
  fetchStores: (...args: Parameters<typeof fetchStores>) =>
    mocks.fetchStores(...args),
}));

vi.mock("../../lib/detectCountry", () => ({
  detectCountry: (...args: Parameters<typeof detectCountry>) =>
    mocks.detectCountry(...args),
}));

const countryNames: Record<string, string> = {
  KE: "Kenya",
  US: "United States",
  CA: "Canada",
};

vi.mock("../../lib/deliveryLocations", () => ({
  SUPPORTED_COUNTRIES: ["KE", "US", "CA"],
  getCountryName: (code: string) => countryNames[code] || code,
  loadCityMapPoints: (...args: Parameters<typeof loadCityMapPoints>) =>
    mocks.loadCityMapPoints(...args),
}));

import StoreMap from "./StoreMap";

// The dialog is lazy-loaded. Load it once up front, as a warm browser cache
// would; its cold first import can outlast the default wait when the whole
// suite runs in parallel.
beforeAll(async () => {
  await import("./StoreMapDialog");
});

const PUBLIC_NAIROBI_STORE = {
  id: "store-1",
  name: "Urban Revolt",
  tenantSlug: "urban-revolt",
  isPublic: true,
  status: "APPROVED",
  locationCountry: "KE",
  locationCity: "Nairobi",
  description: "Streetwear in Nairobi",
};

function renderMap() {
  return renderWithQueryClient(
    <MemoryRouter>
      <StoreMap />
    </MemoryRouter>,
  );
}

async function openMap(user: UserEvent) {
  await user.click(screen.getByRole("button", { name: "Open store map" }));
  expect(
    await screen.findByRole("heading", { name: "Find stores around you" }),
  ).toBeInTheDocument();
}

describe("StoreMap", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.detectCountry.mockResolvedValue("ke");
    mocks.fetchAreas.mockResolvedValue([
      { id: 1, slug: "fashion", name: "Fashion" },
      { id: 2, slug: "food", name: "Food" },
    ]);
    mocks.fetchStores.mockResolvedValue([PUBLIC_NAIROBI_STORE]);
    mocks.loadCityMapPoints.mockResolvedValue([
      { name: "Nairobi", latitude: -1.2864, longitude: 36.8172 },
    ]);
  });

  it("shows only approved public stores in the detected country with a city and opens the city directory", async () => {
    const user = userEvent.setup();
    mocks.fetchStores.mockResolvedValue([
      PUBLIC_NAIROBI_STORE,
      {
        ...PUBLIC_NAIROBI_STORE,
        id: "private",
        name: "Private",
        isPublic: false,
      },
      {
        ...PUBLIC_NAIROBI_STORE,
        id: "pending",
        name: "Pending",
        status: "PENDING",
      },
      {
        ...PUBLIC_NAIROBI_STORE,
        id: "abroad",
        name: "Abroad",
        locationCountry: "US",
      },
      {
        ...PUBLIC_NAIROBI_STORE,
        id: "no-city",
        name: "No city",
        locationCity: "",
      },
    ]);

    renderMap();
    await openMap(user);

    expect(
      await screen.findByRole("button", { name: "Nairobi, 1 public stores" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/1 city.*1 store/)).toBeInTheDocument();
    expect(mocks.fetchStores).toHaveBeenCalledWith({ buyerCountry: "KE" });
    expect(mocks.loadCityMapPoints).toHaveBeenCalledWith("KE");

    await user.click(
      within(screen.getByRole("complementary")).getByRole("button", {
        name: /Nairobi/,
      }),
    );
    const directory = screen.getByRole("complementary");
    expect(
      within(directory).getByRole("heading", { name: "Nairobi" }),
    ).toBeInTheDocument();
    expect(
      within(directory).getByRole("link", { name: /Urban Revolt/ }),
    ).toHaveAttribute("href", "/store/urban-revolt");
    expect(within(directory).queryByText("Private")).not.toBeInTheDocument();
    expect(within(directory).queryByText("Pending")).not.toBeInTheDocument();
  });

  it("puts a store saved before regions existed on the same city marker", async () => {
    const user = userEvent.setup();
    mocks.loadCityMapPoints.mockResolvedValue([
      {
        name: "Nairobi",
        regionCode: "KE-30",
        regionName: "Nairobi County",
        latitude: -1.2864,
        longitude: 36.8172,
      },
    ]);
    mocks.fetchStores.mockResolvedValue([
      PUBLIC_NAIROBI_STORE,
      {
        ...PUBLIC_NAIROBI_STORE,
        id: "store-2",
        name: "Newer Shop",
        tenantSlug: "newer-shop",
        locationRegion: "KE-30",
      },
    ]);

    renderMap();
    await openMap(user);

    expect(
      await screen.findByRole("button", {
        name: "Nairobi, Nairobi County, 2 public stores",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/1 city.*2 stores/)).toBeInTheDocument();
  });

  it("requests stores for the selected area and clears the selected city", async () => {
    const user = userEvent.setup();
    renderMap();
    await openMap(user);

    await user.click(
      await screen.findByRole("button", { name: "Nairobi, 1 public stores" }),
    );
    expect(
      screen.getByRole("heading", { name: "Nairobi" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "Area" }));
    await user.click(await screen.findByRole("option", { name: "Food" }));

    await waitFor(() =>
      expect(mocks.fetchStores).toHaveBeenLastCalledWith({
        areaSlug: "food",
        buyerCountry: "KE",
      }),
    );
    expect(
      screen.getByRole("heading", { name: "Browse by city" }),
    ).toBeInTheDocument();
  });

  it("keeps the city directory usable when map-point data is unavailable", async () => {
    const user = userEvent.setup();
    mocks.loadCityMapPoints.mockRejectedValue(
      new Error("Map data unavailable"),
    );
    renderMap();
    await openMap(user);

    expect(
      await screen.findByText(
        "Some city names do not have a map position yet.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Nairobi, 1 public stores" }),
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("complementary")).getByRole("button", {
        name: /Nairobi/,
      }),
    ).toBeInTheDocument();
  });

  it("reports store-loading errors and allows the dialog to close", async () => {
    const user = userEvent.setup();
    mocks.fetchStores.mockRejectedValue(new Error("API unavailable"));
    renderMap();
    await openMap(user);

    expect(
      await screen.findByText(
        "Store locations could not be loaded. Please try again.",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close store map" }));
    await waitForElementToBeRemoved(() =>
      screen.queryByRole("heading", { name: "Find stores around you" }),
    );
  });

  it("shows cached results when reopened instead of fetching again", async () => {
    const user = userEvent.setup();
    renderMap();
    await openMap(user);
    await screen.findByRole("button", { name: "Nairobi, 1 public stores" });

    await user.click(screen.getByRole("button", { name: "Close store map" }));
    await waitForElementToBeRemoved(() =>
      screen.queryByRole("heading", { name: "Find stores around you" }),
    );
    await openMap(user);

    expect(
      screen.getByRole("button", { name: "Nairobi, 1 public stores" }),
    ).toBeInTheDocument();
    expect(mocks.fetchStores).toHaveBeenCalledTimes(1);
    expect(mocks.fetchAreas).toHaveBeenCalledTimes(1);
    expect(mocks.loadCityMapPoints).toHaveBeenCalledTimes(1);
  });
});

describe("StoreMap country selector", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.detectCountry.mockResolvedValue("ke");
    mocks.fetchAreas.mockResolvedValue([
      { id: 1, slug: "fashion", name: "Fashion" },
      { id: 2, slug: "food", name: "Food" },
    ]);
    mocks.fetchStores.mockResolvedValue([PUBLIC_NAIROBI_STORE]);
    mocks.loadCityMapPoints.mockResolvedValue([
      { name: "Nairobi", latitude: -1.2864, longitude: 36.8172 },
    ]);
  });

  it("lets shoppers search and choose a country", async () => {
    const user = userEvent.setup();
    renderMap();
    await openMap(user);

    const countryInput = screen.getByRole("combobox", { name: "Country" });
    await user.click(countryInput);
    await user.type(countryInput, "United States");
    await user.click(
      await screen.findByRole("option", { name: /United States/ }),
    );

    expect(
      screen.getByRole("combobox", { name: "Country" }).parentElement,
    ).toHaveTextContent("🇺🇸");

    await waitFor(() =>
      expect(mocks.fetchStores).toHaveBeenLastCalledWith({
        buyerCountry: "US",
      }),
    );
  });
});
