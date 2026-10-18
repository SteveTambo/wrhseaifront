import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type {
  fetchCatalog,
  fetchPrivateStore,
  fetchStore,
} from "../../api/marketplaceApi";
import type { fetchMyStoreProfile } from "../../api/storeProfileApi";
import type { detectCountry } from "../../lib/detectCountry";
import type { storeManifestHref } from "../../lib/storeManifest";

const mocks = vi.hoisted(() => ({
  fetchCatalog: vi.fn(),
  fetchPrivateStore: vi.fn(),
  fetchStore: vi.fn(),
  fetchMyStoreProfile: vi.fn(),
  detectCountry: vi.fn(),
  navigate: vi.fn(),
  useSelector: vi.fn(),
  useDocumentMeta: vi.fn(),
  useAppManifest: vi.fn(),
  storeManifestHref: vi.fn(),
}));

vi.mock("../../api/marketplaceApi", () => ({
  fetchCatalog: (...args: Parameters<typeof fetchCatalog>) =>
    mocks.fetchCatalog(...args),
  fetchPrivateStore: (...args: Parameters<typeof fetchPrivateStore>) =>
    mocks.fetchPrivateStore(...args),
  fetchStore: (...args: Parameters<typeof fetchStore>) =>
    mocks.fetchStore(...args),
}));

vi.mock("../../api/storeProfileApi", () => ({
  fetchMyStoreProfile: (...args: Parameters<typeof fetchMyStoreProfile>) =>
    mocks.fetchMyStoreProfile(...args),
}));

vi.mock("../../lib/detectCountry", () => ({
  cachedCountry: () => undefined,
  detectCountry: (...args: Parameters<typeof detectCountry>) =>
    mocks.detectCountry(...args),
}));

vi.mock("../../lib/cloudinaryImage", () => ({
  cloudinaryUrl: (url: string, width: number) => `cloudinary:${url}:${width}`,
  cloudinarySrcSet: (url: string, widths: number[]) =>
    widths.map((width) => `cloudinary:${url}:${width}w`).join(", "),
}));
// The slice selectors only read the signed-in user from the root state.
type AuthSnapshot = { auth?: { user?: unknown } } | undefined;

vi.mock("../../redux/authSlice", () => ({
  selectIsAuthenticated: (state: AuthSnapshot) => Boolean(state?.auth?.user),
  selectCurrentUser: (state: AuthSnapshot) => state?.auth?.user ?? null,
}));
vi.mock("../../redux/store", () => ({ persistor: null }));
vi.mock("react-redux", () => ({ useSelector: mocks.useSelector }));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
  };
});

vi.mock("../../hooks/useDocumentMeta", () => ({
  default: (...args: unknown[]) => mocks.useDocumentMeta(...args),
}));

vi.mock("../../hooks/useAppManifest", () => ({
  default: (...args: unknown[]) => mocks.useAppManifest(...args),
}));

vi.mock("../../lib/storeManifest", () => ({
  storeManifestHref: (...args: Parameters<typeof storeManifestHref>) =>
    mocks.storeManifestHref(...args),
}));

vi.mock("../../components/List/List", () => ({
  default: (props: {
    tenantSlug?: string;
    shareToken?: string | null;
    areaSlug?: string | null;
    categories?: unknown;
    subCats?: unknown;
    maxPrice?: unknown;
    sort?: string;
  }) => (
    <div data-testid="list">
      <span data-testid="list-tenant">{props.tenantSlug}</span>
      <span data-testid="list-share">{props.shareToken || ""}</span>
      <span data-testid="list-area">{props.areaSlug || ""}</span>
      <span data-testid="list-categories">
        {JSON.stringify(props.categories)}
      </span>
      <span data-testid="list-subcats">{JSON.stringify(props.subCats)}</span>
      <span data-testid="list-max">{String(props.maxPrice)}</span>
      <span data-testid="list-sort">{props.sort}</span>
    </div>
  ),
}));

vi.mock("../../components/CategoryCarousel/CategoryCarousel", () => ({
  default: ({
    categories,
    activeId,
    onSelect,
    canAddCategory,
  }: {
    categories?: Array<{ id: number; title: string; categoryIds?: number[] }>;
    activeId: unknown;
    onSelect: (id: number | undefined) => void;
    canAddCategory: boolean;
  }) => (
    <div data-testid="categories">
      <span data-testid="active-category">{String(activeId)}</span>
      <span data-testid="can-add-category">{String(canAddCategory)}</span>
      <span>{categories?.map((c) => c.title).join(",")}</span>
      <span data-testid="category-filter-ids">
        {JSON.stringify(
          categories?.map((category) => category.categoryIds || [category.id]),
        )}
      </span>
      <button type="button" onClick={() => onSelect(categories?.[0]?.id)}>
        Select first category
      </button>
      <button type="button" onClick={() => onSelect(7)}>
        Select category 7
      </button>
    </div>
  ),
}));

vi.mock("../../components/CatalogFilters/CatalogFilters", () => ({
  default: ({
    subCategories,
    selectedSubCats,
    setSelectedSubCats,
    maxPrice,
    setMaxPrice,
    sort,
    setSort,
  }: {
    subCategories: unknown;
    selectedSubCats: unknown;
    setSelectedSubCats: (value: string[]) => void;
    maxPrice: unknown;
    setMaxPrice: (value: string) => void;
    sort: string;
    setSort: (value: string) => void;
  }) => (
    <div data-testid="filters">
      <span data-testid="filter-subcats">{JSON.stringify(subCategories)}</span>
      <span data-testid="selected-subcats">
        {JSON.stringify(selectedSubCats)}
      </span>
      <span data-testid="filter-max">{String(maxPrice)}</span>
      <span data-testid="filter-sort">{sort}</span>
      <button type="button" onClick={() => setSelectedSubCats(["sub-2"])}>
        Select subcategory
      </button>
      <button type="button" onClick={() => setMaxPrice("25")}>
        Set max price
      </button>
      <button type="button" onClick={() => setSort("desc")}>
        Sort descending
      </button>
    </div>
  ),
}));

vi.mock("../../components/Donate/Donate", () => ({
  default: ({ store }: { store: { name: string } }) => (
    <button type="button">Donate to {store.name}</button>
  ),
}));

vi.mock("../../components/ReportModal/ReportModal", () => ({
  default: ({
    open,
    title,
    targetId,
  }: {
    open: boolean;
    title: string;
    targetId: string | number;
  }) =>
    open ? (
      <div role="dialog">
        {title} {targetId}
      </div>
    ) : null,
}));

import Store from "./Store";

const STORE = {
  id: "store-1",
  tenantSlug: "acme",
  name: "Acme Market",
  description: "A test store",
  logoUrl: "logo.jpg",
  bannerUrl: "banner.jpg",
  acceptsDonations: true,
  donationReason: "Support the shop",
};

const renderStore = (path = "/store/acme", authenticated = false) => {
  mocks.useSelector.mockImplementation((selector) =>
    selector({ auth: { user: authenticated ? { id: "u1" } : null } }),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/store/private/:shareToken" element={<Store />} />
          <Route path="/store/:tenantSlug" element={<Store />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("Store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.detectCountry.mockResolvedValue("ke");
    mocks.fetchStore.mockResolvedValue(STORE);
    mocks.fetchPrivateStore.mockResolvedValue(STORE);
    mocks.fetchMyStoreProfile.mockResolvedValue(null);
    mocks.fetchCatalog.mockImplementation((path) =>
      Promise.resolve(
        path === "/categories"
          ? [
              { id: 1, title: "Food" },
              { id: 7, title: "Events" },
            ]
          : [{ id: "sub-2", title: "Tickets" }],
      ),
    );
    mocks.storeManifestHref.mockReturnValue("/store-manifest.json");
  });

  it("loads a public store only after country detection and renders its catalog context", async () => {
    renderStore();

    // A skeleton stands in for the name until the store arrives.
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveTextContent(
      /w/,
    );
    expect(mocks.fetchStore).not.toHaveBeenCalled();

    expect(
      await screen.findByRole("heading", { name: "Acme Market" }),
    ).toBeInTheDocument();

    expect(mocks.fetchStore).toHaveBeenCalledWith("acme", {
      buyerCountry: "KE",
    });
    expect(mocks.fetchPrivateStore).not.toHaveBeenCalled();

    await waitFor(() => expect(mocks.fetchCatalog).toHaveBeenCalledTimes(2));
    expect(mocks.fetchCatalog).toHaveBeenCalledWith("/categories", {
      tenantSlug: "acme",
      sort: "title:asc",
    });
    expect(mocks.fetchCatalog).toHaveBeenCalledWith("/sub-categories", {
      tenantSlug: "acme",
      sort: "title:asc",
    });
    expect(screen.getByTestId("list-tenant")).toHaveTextContent("acme");
    expect(screen.getByTestId("list-share")).toHaveTextContent("");
  });

  it("uses the private-store API and the returned tenant slug for a shared link", async () => {
    const privateStore = { ...STORE, tenantSlug: "private-acme" };
    mocks.fetchPrivateStore.mockResolvedValueOnce(privateStore);

    renderStore("/store/private/secret-token");

    await screen.findByRole("heading", { name: "Acme Market" });
    expect(mocks.fetchPrivateStore).toHaveBeenCalledWith("secret-token", {
      buyerCountry: "KE",
    });
    expect(mocks.fetchStore).not.toHaveBeenCalled();

    await waitFor(() =>
      expect(mocks.fetchCatalog).toHaveBeenCalledWith("/categories", {
        tenantSlug: "private-acme",
        shareToken: "secret-token",
        sort: "title:asc",
      }),
    );
    expect(screen.getByTestId("list-tenant")).toHaveTextContent("private-acme");
    expect(screen.getByTestId("list-share")).toHaveTextContent("secret-token");
  });

  it("sends an old private link on to the public page once the store is listed", async () => {
    mocks.fetchPrivateStore.mockResolvedValueOnce({
      ...STORE,
      isPublic: true,
      status: "APPROVED",
    });

    renderStore("/store/private/old-token");

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith("/store/acme", {
        replace: true,
      }),
    );
  });

  it("stays on a private link while the store is still private", async () => {
    mocks.fetchPrivateStore.mockResolvedValueOnce({
      ...STORE,
      isPublic: false,
      status: "APPROVED",
    });

    renderStore("/store/private/live-token");

    await screen.findByRole("heading", { name: "Acme Market" });
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("shows the not-found state when the store request fails", async () => {
    mocks.fetchStore.mockRejectedValueOnce(
      Object.assign(new Error("404"), { response: { status: 404 } }),
    );
    renderStore();

    expect(
      await screen.findByText("This store couldn't be found."),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("list")).not.toBeInTheDocument();
  });

  it("offers a retry, not a not-found message, when the connection fails", async () => {
    mocks.fetchStore.mockRejectedValueOnce(new Error("Network Error"));
    renderStore();

    expect(
      await screen.findByText("We couldn't load this store right now."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("This store couldn't be found."),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Acme Market" }),
    ).toBeInTheDocument();
  });

  it("redirects unauthenticated buyers to login with the current location", async () => {
    renderStore("/store/acme", false);

    await screen.findByRole("heading", { name: "Acme Market" });
    await userEvent.click(
      screen.getByRole("button", { name: "Message merchant" }),
    );

    expect(mocks.navigate).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledWith(
      "/login",
      expect.objectContaining({ state: expect.any(Object) }),
    );
    const state = mocks.navigate.mock.calls[0][1].state;
    expect(state.from).toBeTruthy();
  });

  it("navigates authenticated buyers to the merchant conversation", async () => {
    renderStore("/store/acme", true);

    await screen.findByRole("heading", { name: "Acme Market" });
    await userEvent.click(
      screen.getByRole("button", { name: "Message merchant" }),
    );

    expect(mocks.navigate).toHaveBeenCalledWith("/messages?storeId=store-1");
  });

  it("shows donation and report actions only when their conditions are met", async () => {
    renderStore("/store/acme", true);

    await screen.findByRole("heading", { name: "Acme Market" });
    expect(
      screen.getByRole("button", { name: "Donate to Acme Market" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Report" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Report" }));
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Report Store store-1",
    );
    expect(screen.getByText("Support the shop")).toBeInTheDocument();
  });

  it("hides the report action on the merchant's own store", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue({ tenantSlug: "acme" });
    renderStore("/store/acme", true);

    await screen.findByRole("heading", { name: "Acme Market" });
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Report" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("hides the report action from unauthenticated buyers", async () => {
    renderStore("/store/acme", false);

    await screen.findByRole("heading", { name: "Acme Market" });
    expect(
      screen.queryByRole("button", { name: "Report" }),
    ).not.toBeInTheDocument();
  });

  it("only enables the add-category card on the authenticated owner's store", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue({ tenantSlug: "acme" });
    renderStore("/store/acme", true);

    await screen.findByRole("heading", { name: "Acme Market" });
    await waitFor(() =>
      expect(screen.getByTestId("can-add-category")).toHaveTextContent("true"),
    );
    // The owner check must not sign a visitor out if their session is gone.
    expect(mocks.fetchMyStoreProfile).toHaveBeenCalledWith({
      keepSession: true,
    });

    mocks.fetchMyStoreProfile.mockResolvedValue({
      tenantSlug: "my-other-store",
    });
    renderStore("/store/acme", true);

    await screen.findAllByRole("heading", { name: "Acme Market" });
    expect(screen.getAllByTestId("can-add-category").at(-1)).toHaveTextContent(
      "false",
    );
  });

  it("passes category and filter selections through to the product list", async () => {
    renderStore();

    await screen.findByRole("heading", { name: "Acme Market" });
    expect(screen.getByTestId("list-categories")).toHaveTextContent("[]");
    expect(screen.getByTestId("list-subcats")).toHaveTextContent("[]");
    expect(screen.getByTestId("list-max")).toHaveTextContent("null");
    expect(screen.getByTestId("list-sort")).toHaveTextContent("asc");

    await userEvent.click(
      screen.getByRole("button", { name: "Select category 7" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Select subcategory" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Set max price" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Sort descending" }),
    );

    expect(screen.getByTestId("list-categories")).toHaveTextContent("[7]");
    expect(screen.getByTestId("list-subcats")).toHaveTextContent('["sub-2"]');
    expect(screen.getByTestId("list-max")).toHaveTextContent("25");
    expect(screen.getByTestId("list-sort")).toHaveTextContent("desc");
    expect(screen.getByTestId("active-category")).toHaveTextContent("7");
  });

  it("keeps every store area reachable after Cinema is added and groups duplicate categories", async () => {
    const multiAreaStore = {
      ...STORE,
      areaId: 1,
      areas: [
        { id: 1, slug: "fashion", name: "Fashion" },
        { id: 2, slug: "events", name: "Events" },
        { id: 3, slug: "cinema", name: "Cinema" },
        { id: 4, slug: "food", name: "Food" },
      ],
    };
    mocks.fetchStore.mockResolvedValueOnce(multiAreaStore);
    mocks.fetchCatalog.mockImplementation((path) =>
      Promise.resolve(
        path === "/categories"
          ? [
              { id: 1, title: "Apparel", areaId: 1 },
              { id: 2, title: "APPAREL", areaId: 1 },
              { id: 3, title: "Tickets", areaId: 2 },
              { id: 4, title: "Screenings", areaId: 3 },
              { id: 5, title: "Snacks", areaId: 4 },
            ]
          : [],
      ),
    );

    renderStore();

    await screen.findByRole("heading", { name: "Acme Market" });
    expect(await screen.findByText("Apparel")).toBeInTheDocument();
    expect(screen.queryByText("APPAREL")).not.toBeInTheDocument();
    expect(screen.getByTestId("category-filter-ids")).toHaveTextContent(
      "[[1,2]]",
    );
    expect(screen.getByTestId("list-area")).toHaveTextContent("fashion");
    await userEvent.click(
      screen.getByRole("button", { name: "Select first category" }),
    );
    expect(screen.getByTestId("list-categories")).toHaveTextContent("[1,2]");

    await userEvent.click(
      screen.getByRole("button", { name: "Movies & screenings" }),
    );
    expect(await screen.findByText("Screenings")).toBeInTheDocument();
    expect(screen.queryByText("Apparel")).not.toBeInTheDocument();
    expect(screen.getByTestId("list-area")).toHaveTextContent("cinema");

    await userEvent.click(screen.getByRole("button", { name: "Events" }));
    expect(await screen.findByText("Tickets")).toBeInTheDocument();
    expect(screen.queryByText("Screenings")).not.toBeInTheDocument();
    expect(screen.getByTestId("list-area")).toHaveTextContent("events");
  });

  it("publishes document metadata and a store manifest once the store exists", async () => {
    renderStore();

    await screen.findByRole("heading", { name: "Acme Market" });
    expect(mocks.useDocumentMeta).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Acme Market",
        // The store's own text leads; see lib/seoText.
        description: expect.stringMatching(/^A test store\. Shop Acme Market/),
        path: "/store/acme",
      }),
    );
    expect(mocks.storeManifestHref).toHaveBeenCalledWith({
      path: "/store/acme",
      name: "Acme Market",
      logoUrl: "logo.jpg",
    });
    expect(mocks.useAppManifest).toHaveBeenCalledWith("/store-manifest.json");
    expect(screen.getByAltText("Acme Market")).toHaveAttribute(
      "src",
      "cloudinary:logo.jpg:128",
    );
  });
});
