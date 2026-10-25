import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type ProductReviewsComponent from "../../components/ProductReviews/ProductReviews";
import type ReportModalComponent from "../../components/ReportModal/ReportModal";
import type SharedDialogComponent from "../../components/SharedDialog/SharedDialog";

const mocks = vi.hoisted(() => ({
  fetchAreas: vi.fn(),
  fetchPrivateStore: vi.fn(),
  fetchProduct: vi.fn(),
  fetchStore: vi.fn(),
  fetchProductReviews: vi.fn(),
  fetchMyProductReview: vi.fn(),
  saveProductReview: vi.fn(),
  useQuery: vi.fn(),
  useDispatch: vi.fn(),
  useSelector: vi.fn(),
  addToCart: vi.fn((product: unknown) => ({
    type: "cart/addToCart",
    payload: product,
  })),
  resetCart: vi.fn<(...args: unknown[]) => { type: string }>(() => ({
    type: "cart/resetCart",
  })),
  showToast: vi.fn(),
  useDocumentMeta: vi.fn(),
  useJsonLd: vi.fn(),
  dispatch: vi.fn(),
}));

vi.mock("../../api/marketplaceApi", () => ({
  fetchAreas: (...args: unknown[]) => mocks.fetchAreas(...args),
  fetchPrivateStore: (...args: unknown[]) => mocks.fetchPrivateStore(...args),
  fetchProduct: (...args: unknown[]) => mocks.fetchProduct(...args),
  fetchStore: (...args: unknown[]) => mocks.fetchStore(...args),
}));

vi.mock("../../api/productReviewsApi", () => ({
  fetchProductReviews: (...args: unknown[]) =>
    mocks.fetchProductReviews(...args),
  fetchMyProductReview: (...args: unknown[]) =>
    mocks.fetchMyProductReview(...args),
  saveProductReview: (...args: unknown[]) => mocks.saveProductReview(...args),
}));

vi.mock("../../components/ProductReviews/ProductReviews", () => ({
  default: ({
    productId,
  }: React.ComponentProps<typeof ProductReviewsComponent>) => (
    <section data-testid="product-reviews">Reviews for {productId}</section>
  ),
}));

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal()),
  useQuery: (...args: unknown[]) => mocks.useQuery(...args),
  // useQuery is stubbed, so there is no provider; no early product here.
  useQueryClient: () => ({ getQueryData: vi.fn(), setQueryData: vi.fn() }),
}));
vi.mock("react-redux", () => ({
  useDispatch: (...args: unknown[]) => mocks.useDispatch(...args),
  useSelector: (...args: unknown[]) => mocks.useSelector(...args),
}));

vi.mock("../../redux/cartReducer", async (importOriginal) => ({
  ...(await importOriginal()),
  addToCart: (product: unknown) => mocks.addToCart(product),
  resetCart: (...args: unknown[]) => mocks.resetCart(...args),
}));
// The slice selectors only read the signed-in user from the root state.
type AuthSnapshot = { auth?: { user?: unknown } } | undefined;

vi.mock("../../redux/authSlice", async (importOriginal) => ({
  ...(await importOriginal()),
  selectIsAuthenticated: (state: AuthSnapshot) => Boolean(state?.auth?.user),
  selectCurrentUser: (state: AuthSnapshot) => state?.auth?.user ?? null,
}));
vi.mock("../../lib/toastStore", () => ({
  showToast: (...args: unknown[]) => mocks.showToast(...args),
}));

vi.mock("../../lib/money", () => ({
  formatUsdc: (value: number | null | undefined) =>
    value == null ? "N/A" : String(value),
}));

vi.mock("../../lib/cloudinaryImage", () => ({
  cloudinaryUrl: (url: string, width: number) => `cloudinary:${url}:${width}`,
  cloudinarySrcSet: (url: string, widths: number[]) =>
    widths.map((width) => `cloudinary:${url}:${width}w`).join(", "),
}));
vi.mock("../../hooks/useDocumentMeta", () => ({
  default: (...args: unknown[]) => mocks.useDocumentMeta(...args),
}));
vi.mock("../../hooks/useJsonLd", () => ({
  default: (...args: unknown[]) => mocks.useJsonLd(...args),
}));

vi.mock("./ProductSkeleton", () => ({
  default: () => <div data-testid="product-skeleton">Loading product</div>,
}));

vi.mock("../../components/ReportModal/ReportModal", () => ({
  default: ({
    open,
    title,
    targetId,
  }: React.ComponentProps<typeof ReportModalComponent>) =>
    open ? (
      <div role="dialog">
        {title} {targetId}
      </div>
    ) : null,
}));

vi.mock("../../components/SharedDialog/SharedDialog", () => ({
  default: ({
    open,
    children,
  }: React.ComponentProps<typeof SharedDialogComponent>) =>
    open ? <div role="dialog">{children}</div> : null,
}));

import Product from "./Product";

const PRODUCT = {
  id: 42,
  title: "Concert Pass",
  description: "Front-row access",
  price: 12.5,
  img: "main.jpg",
  img2: "alt.jpg",
  quantity: 3,
  eventStage: "upcoming",
  eventDate: "2099-10-20T00:00:00.000Z",
  tenantSlug: "acme",
  vendor: "Acme Events",
  categories: [{ id: 1, title: "Events", areaId: "area-1" }],
  isConsignment: true,
  supplierWallet: "supplier-wallet",
};

const STORE = { id: "store-1", name: "Acme Market", tenantSlug: "acme" };
const AREAS = [
  { id: "area-1", slug: "events", name: "Events" },
  { id: "area-2", slug: "fashion", name: "Fashion" },
  { id: "food-area", slug: "food", name: "Food" },
];

// Product fixtures are loose on purpose: tests override single fields such as eventStage.
let productResult: Record<string, unknown> | null;
let privateStoreResult: typeof STORE | null;
let publicStoreResult: typeof STORE | null;
let ownStoreResult: { tenantSlug: string } | null = null;
let cartProducts: unknown[];
let authenticated: boolean;

const ProductRoute = () => (
  <Routes>
    <Route path="/product/:id" element={<Product />} />
  </Routes>
);

const renderProduct = (path = "/product/42") => {
  mocks.useDispatch.mockReturnValue(mocks.dispatch);
  mocks.useSelector.mockImplementation((selector) =>
    selector({
      auth: { user: authenticated ? { id: "u1" } : null },
      cart: { products: cartProducts },
    }),
  );

  return render(
    <MemoryRouter initialEntries={[path]}>
      <ProductRoute />
    </MemoryRouter>,
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchProductReviews.mockResolvedValue({
    reviews: [],
    averageRating: null,
    totalCount: 0,
  });
  mocks.fetchMyProductReview.mockResolvedValue(null);
  mocks.useQuery.mockImplementation(({ queryKey }) => {
    const key = queryKey[0];
    if (queryKey.includes("my-store-profile-for-store-owner-check")) {
      return { data: ownStoreResult, isPending: false, isError: false };
    }
    if (key === "areas") {
      return {
        data: AREAS,
        isPending: false,
        isFetching: false,
        isError: false,
      };
    }
    if (key === "product") {
      return {
        data: productResult,
        isPending: false,
        isFetching: false,
      };
    }
    if (key === "store") {
      const isPrivate = Boolean(queryKey[1]?.shareToken);
      return {
        data: isPrivate
          ? privateStoreResult
          : queryKey[1]?.tenantSlug
            ? publicStoreResult
            : null,
        isPending: false,
        isFetching: false,
        isError: false,
      };
    }
    return { data: null, isPending: false, isFetching: false, isError: false };
  });

  productResult = { ...PRODUCT };
  privateStoreResult = STORE;
  publicStoreResult = STORE;
  ownStoreResult = null;
  cartProducts = [];
  authenticated = false;
  mocks.dispatch = vi.fn();
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, "ResizeObserver");
  document.body.classList.remove("hasBottomBar");
  document.documentElement.style.removeProperty("--bottomBarH");
});

describe("Product", () => {
  it.each([
    { area: "Beauty", title: "Daily Face Serum" },
    { area: "Food", title: "Lunch Box" },
  ])(
    "renders a $area listing as a standard product, not a ticket",
    ({ area, title }) => {
      productResult = {
        ...PRODUCT,
        title,
        eventStage: null,
        eventDate: null,
        categories: [{ id: 2, title: area, areaId: "area-2" }],
      };

      renderProduct();

      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
      expect(screen.queryByText("Upcoming")).not.toBeInTheDocument();
      expect(screen.queryByText(/event ends/i)).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /add to cart/i }),
      ).toBeInTheDocument();
    },
  );

  it("renders product details, seller, event metadata and schema data", async () => {
    renderProduct();

    expect(
      await screen.findByRole("heading", { name: "Concert Pass" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Acme Market")).toHaveAttribute(
      "href",
      "/store/acme",
    );
    expect(screen.getByText("$12.5 USDC")).toBeInTheDocument();
    expect(screen.getByText("Front-row access")).toBeInTheDocument();
    expect(screen.getByText("Upcoming")).toBeInTheDocument();
    expect(screen.getByText(/Event ends/)).toBeInTheDocument();
    expect(screen.getByText("Vendor")).toBeInTheDocument();
    expect(screen.getByText("Acme Events")).toBeInTheDocument();
    expect(screen.getByText("Events")).toBeInTheDocument();
    expect(screen.getByTestId("product-reviews")).toHaveTextContent("42");

    expect(mocks.useJsonLd).toHaveBeenCalledWith(
      expect.objectContaining({
        "@type": "Product",
        name: "Concert Pass",
        brand: { "@type": "Brand", name: "Acme Events" },
        offers: expect.objectContaining({
          priceCurrency: "USD",
          price: 12.5,
        }),
      }),
    );
  });

  it("shows a skeleton while the product query is pending", () => {
    mocks.useQuery.mockImplementation(({ queryKey }) => {
      if (queryKey[0] === "product") {
        return { data: undefined, isPending: true, isFetching: true };
      }
      return {
        data: null,
        isPending: false,
        isFetching: false,
        isError: false,
      };
    });

    renderProduct();
    expect(screen.getByTestId("product-skeleton")).toBeInTheDocument();
  });

  it.each([
    ["fails", { data: undefined, isError: true, isSuccess: false }],
    ["finds no store", { data: null, isError: false, isSuccess: true }],
  ])(
    "shows the product as unavailable when a private store lookup %s",
    (_label, storeState) => {
      mocks.useQuery.mockImplementation(({ queryKey }) => {
        if (queryKey[0] === "store") {
          return { ...storeState, isPending: false, isFetching: false };
        }
        if (queryKey[0] === "product") {
          // Disabled until the store resolves, so it never leaves pending.
          return { data: undefined, isPending: true, isFetching: false };
        }
        return {
          data: AREAS,
          isPending: false,
          isFetching: false,
          isError: false,
        };
      });

      renderProduct("/product/42?store=revoked-token");

      expect(screen.queryByTestId("product-skeleton")).not.toBeInTheDocument();
      expect(screen.getByText("Product unavailable")).toBeInTheDocument();
    },
  );

  describe("when the areas list fails to load", () => {
    const failAreas = (refetch = vi.fn()) => {
      const base = mocks.useQuery.getMockImplementation();
      if (!base) throw new Error("useQuery mock is not set");
      mocks.useQuery.mockImplementation((options) =>
        options.queryKey[0] === "areas"
          ? {
              data: undefined,
              isPending: false,
              isFetching: false,
              isError: true,
              refetch,
            }
          : base(options),
      );
      return refetch;
    };

    it("still adds to cart when the product names its own area", async () => {
      const user = userEvent.setup();
      failAreas();
      productResult = {
        ...PRODUCT,
        categories: [
          { id: 1, title: "Events", areaId: "area-1", areaSlug: "events" },
        ],
      };

      renderProduct();
      await user.click(screen.getByRole("button", { name: /add to cart/i }));

      expect(mocks.addToCart).toHaveBeenCalled();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("offers a retry instead of a silently disabled button", async () => {
      const user = userEvent.setup();
      const refetch = failAreas();

      renderProduct();

      expect(
        screen.getByRole("button", { name: /add to cart/i }),
      ).toBeDisabled();
      expect(screen.getByRole("alert")).toHaveTextContent(
        /couldn't load this product's details/i,
      );
      await user.click(screen.getByRole("button", { name: "Try again" }));
      expect(refetch).toHaveBeenCalled();
    });
  });

  it("adds the selected quantity to the cart and resets the picker", async () => {
    const user = userEvent.setup();
    renderProduct();

    const increase = screen.getByRole("button", { name: "Increase quantity" });
    await user.click(increase);
    await user.click(increase);
    expect(
      screen.getByText("3", { selector: ".qtyStepper span" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add to cart" }));

    expect(mocks.addToCart).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 42,
        title: "Concert Pass",
        quantity: 3,
        tenantSlug: "acme",
        areaIds: ["area-1"],
        isConsignment: true,
        supplierWallet: "supplier-wallet",
      }),
    );
    expect(mocks.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: "cart/addToCart" }),
    );
    expect(mocks.showToast).toHaveBeenCalledWith(
      "3 × Concert Pass added to cart!",
      "success",
    );
    expect(
      screen.getByText("1", { selector: ".qtyStepper span" }),
    ).toBeInTheDocument();
  });

  it("shows an error when a sneaker is added without choosing a shoe size", async () => {
    const user = userEvent.setup();
    productResult = {
      ...PRODUCT,
      eventStage: null,
      sizes: ["EU 40"],
      categories: [
        { id: 3, title: "Sneakers", areaId: "area-3", areaSlug: "sneakers" },
      ],
    };
    renderProduct();

    const add = screen.getByRole("button", { name: "Add to cart" });
    expect(add).toBeEnabled();
    await user.click(add);

    expect(mocks.showToast).toHaveBeenCalledWith("Choose a shoe size", "error");
    expect(mocks.addToCart).not.toHaveBeenCalled();
  });

  it("shows an error when fashion sizes use the standard fallback list", async () => {
    const user = userEvent.setup();
    productResult = {
      ...PRODUCT,
      eventStage: null,
      sizes: [],
      categories: [
        { id: 2, title: "Fashion", areaId: "area-2", areaSlug: "fashion" },
      ],
    };
    renderProduct();

    await user.click(screen.getByRole("button", { name: "Add to cart" }));

    expect(mocks.showToast).toHaveBeenCalledWith("Choose a size", "error");
    expect(mocks.addToCart).not.toHaveBeenCalled();
  });

  it("explains when cinema seats are required before adding to cart", async () => {
    const user = userEvent.setup();
    productResult = {
      ...PRODUCT,
      eventStage: null,
      admissionKind: "CINEMA",
      cinemaScreening: {
        startsAt: "2099-10-15T16:11:00.000Z",
        salesCloseAt: "2099-10-15T16:11:00.000Z",
        timezone: "Africa/Nairobi",
        auditorium: "Screen 2A",
        venueAddress: "Junction Mall",
        seating: { rows: 10, seatsPerRow: 10 },
        takenSeats: [],
        status: "ACTIVE",
      },
    };
    renderProduct();

    const add = screen.getByRole("button", { name: "Add to cart" });
    expect(add).toBeEnabled();
    await user.click(add);

    expect(mocks.showToast).toHaveBeenCalledWith(
      "Pick your seats first.",
      "info",
    );
    expect(mocks.addToCart).not.toHaveBeenCalled();
  });

  it("resets a non-food cart when a Food item is added", async () => {
    const user = userEvent.setup();
    productResult = {
      ...PRODUCT,
      title: "Lunch bowl",
      categories: [{ id: 3, title: "Prepared Food", areaId: "food-area" }],
    };
    cartProducts = [
      {
        id: "fashion-item",
        title: "Shirt",
        tenantSlug: "other-shop",
        areaIds: ["area-2"],
      },
    ];

    renderProduct();
    await user.click(
      await screen.findByRole("button", { name: "Add to cart" }),
    );

    expect(mocks.addToCart).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Lunch bowl",
        areaSlugs: ["food"],
        foodAreaId: "food-area",
      }),
    );
    expect(mocks.showToast).toHaveBeenCalledWith(
      "Cart reset to keep Food orders separate. Lunch bowl was added.",
      "info",
    );
    expect(
      screen.queryByRole("heading", { name: "Start a new cart?" }),
    ).toBeNull();
  });

  it("never lets the quantity stepper exceed stock or fall below one", async () => {
    const user = userEvent.setup();
    renderProduct();

    const increase = screen.getByRole("button", { name: "Increase quantity" });
    const decrease = screen.getByRole("button", { name: "Decrease quantity" });

    expect(decrease).toBeDisabled();
    await user.click(increase);
    await user.click(increase);
    await user.click(increase);
    expect(
      screen.getByText("3", { selector: ".qtyStepper span" }),
    ).toBeInTheDocument();
    expect(increase).toBeDisabled();

    await user.click(decrease);
    expect(
      screen.getByText("2", { selector: ".qtyStepper span" }),
    ).toBeInTheDocument();
    expect(decrease).not.toBeDisabled();
  });

  it("starts a new cart when adding an item from another store", async () => {
    const user = userEvent.setup();
    cartProducts = [
      { id: 9, title: "Other", tenantSlug: "other", quantity: 1 },
    ];
    renderProduct();

    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Start a new cart?");
    expect(mocks.addToCart).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Start new cart" }));

    expect(mocks.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: "cart/resetCart" }),
    );
    expect(mocks.addToCart).toHaveBeenCalledWith(
      expect.objectContaining({ id: 42, tenantSlug: "acme" }),
    );
    expect(mocks.showToast).toHaveBeenCalledWith(
      "Concert Pass added to cart!",
      "success",
    );
  });

  it("allows keeping the current cart when the product belongs to another store", async () => {
    const user = userEvent.setup();
    cartProducts = [
      { id: 9, title: "Other", tenantSlug: "other", quantity: 1 },
    ];
    renderProduct();

    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    await user.click(screen.getByRole("button", { name: "Keep current cart" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.resetCart).not.toHaveBeenCalled();
    expect(mocks.addToCart).not.toHaveBeenCalled();
  });

  it("uses the private store link and private product request when a share token is present", async () => {
    renderProduct("/product/42?store=secret-token");

    await screen.findByRole("heading", { name: "Concert Pass" });
    expect(screen.getByText("Acme Market")).toHaveAttribute(
      "href",
      "/store/private/secret-token",
    );

    const privateStoreQuery = mocks.useQuery.mock.calls.find(
      ([options]) =>
        options.queryKey[0] === "store" &&
        options.queryKey[1]?.shareToken === "secret-token",
    )?.[0];
    expect(privateStoreQuery.queryFn).toBeTypeOf("function");
    await privateStoreQuery.queryFn();
    expect(mocks.fetchPrivateStore).toHaveBeenCalledWith("secret-token");

    const productQuery = mocks.useQuery.mock.calls.find(
      ([options]) => options.queryKey[0] === "product",
    )?.[0];
    expect(productQuery.queryKey).toEqual([
      "product",
      "42",
      { tenantSlug: "acme", shareToken: "secret-token" },
    ]);
    await productQuery.queryFn();
    expect(mocks.fetchProduct).toHaveBeenCalledWith("42", {
      tenantSlug: "acme",
      shareToken: "secret-token",
    });
  });

  it("uses the public store lookup for a normal product", async () => {
    renderProduct();

    await screen.findByRole("heading", { name: "Concert Pass" });
    expect(screen.getByText("Acme Market")).toHaveAttribute(
      "href",
      "/store/acme",
    );
    expect(mocks.fetchStore).not.toHaveBeenCalled();

    const storeQuery = mocks.useQuery.mock.calls.find(
      ([options]) =>
        options.queryKey[0] === "store" &&
        options.queryKey[1]?.tenantSlug === "acme",
    )?.[0];
    expect(storeQuery.queryFn).toBeTypeOf("function");
    await storeQuery.queryFn();
    expect(mocks.fetchStore).toHaveBeenCalledWith("acme");
  });

  it("shows sold-out, ended, and unavailable states instead of the cart action", () => {
    productResult = { ...PRODUCT, eventStage: "sold_out", quantity: 5 };
    const { rerender } = renderProduct();
    expect(
      screen.getByText("Sold out", { selector: ".out-of-stock" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add to cart" }),
    ).not.toBeInTheDocument();

    productResult = {
      ...PRODUCT,
      eventStage: "upcoming",
      eventDate: "2000-01-01T00:00:00.000Z",
      quantity: 5,
    };
    rerender(
      <MemoryRouter initialEntries={["/product/42"]}>
        <ProductRoute />
      </MemoryRouter>,
    );
    expect(screen.getByText("Event ended")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add to cart" }),
    ).not.toBeInTheDocument();

    productResult = { ...PRODUCT, eventStage: null, quantity: 0 };
    rerender(
      <MemoryRouter initialEntries={["/product/42"]}>
        <ProductRoute />
      </MemoryRouter>,
    );
    expect(screen.getByText("No units available")).toBeInTheDocument();
  });

  it("shows closed sales instead of sold out when a Cinema screening still has seats", () => {
    const now = vi
      .spyOn(Date, "now")
      .mockReturnValue(Date.parse("2030-10-15T16:19:00.000Z"));
    productResult = {
      ...PRODUCT,
      quantity: 100,
      eventStage: null,
      eventDate: null,
      admissionKind: "CINEMA",
      cinemaScreening: {
        startsAt: "2030-10-15T16:11:00.000Z",
        salesCloseAt: "2030-10-15T16:11:00.000Z",
        timezone: "Africa/Nairobi",
        auditorium: "Screen 2A",
        venueAddress: "Junction Mall",
        seating: { rows: 10, seatsPerRow: 10 },
        takenSeats: [],
        status: "ACTIVE",
      },
    };

    renderProduct();

    expect(
      screen.getByText("Ticket sales closed · screening started"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Sold out")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add to cart" }),
    ).not.toBeInTheDocument();
    now.mockRestore();
  });

  it("shows the report action for authenticated users and opens the listing report", async () => {
    const user = userEvent.setup();
    authenticated = true;
    renderProduct();

    await screen.findByRole("heading", { name: "Concert Pass" });
    const report = screen.getByRole("button", { name: "Report" });
    expect(report).toBeInTheDocument();

    await user.click(report);
    expect(screen.getByRole("dialog")).toHaveTextContent("Report Listing 42");
  });

  it("hides the report action on the merchant's own product", async () => {
    authenticated = true;
    ownStoreResult = { tenantSlug: "acme" };
    renderProduct();
    await screen.findByRole("heading", { name: "Concert Pass" });
    expect(
      screen.queryByRole("button", { name: "Report" }),
    ).not.toBeInTheDocument();
  });

  it("does not show report controls to unauthenticated users", async () => {
    renderProduct();
    await screen.findByRole("heading", { name: "Concert Pass" });
    expect(
      screen.queryByRole("button", { name: "Report" }),
    ).not.toBeInTheDocument();
  });

  it("cleans up the mobile action-bar body state when the product stops being actionable", async () => {
    const { rerender } = renderProduct();
    expect(document.body).toHaveClass("hasBottomBar");

    productResult = { ...PRODUCT, eventStage: "sold_out", quantity: 0 };
    rerender(
      <MemoryRouter initialEntries={["/product/42"]}>
        <ProductRoute />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(document.body).not.toHaveClass("hasBottomBar");
      expect(
        document.documentElement.style.getPropertyValue("--bottomBarH"),
      ).toBe("");
    });
  });
});
