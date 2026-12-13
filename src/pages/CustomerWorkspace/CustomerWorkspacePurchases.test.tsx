import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { http } from "../../api/httpClient";
import CustomerWorkspace from "./CustomerWorkspace";
import CustomerWorkspaceOrders from "./CustomerWorkspaceOrders";
import CustomerWorkspaceTickets from "./CustomerWorkspaceTickets";

const mocks = vi.hoisted(() => ({
  translate: (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${JSON.stringify(values)}` : key,
  fetchProduct: vi.fn(),
  fetchStore: vi.fn(),
  buildReceiptPdf: vi.fn(),
  savePdf: vi.fn(),
  showToast: vi.fn(),
  isStaleBuildError: vi.fn(),
}));

vi.mock("../../api/httpClient", () => ({
  http: { get: vi.fn() },
}));

vi.mock("../../api/marketplaceApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/marketplaceApi")>()),
  fetchProduct: mocks.fetchProduct,
  fetchStore: mocks.fetchStore,
}));

vi.mock("../../i18n", () => ({
  useTranslation: () => ({
    t: mocks.translate,
  }),
}));

vi.mock("../../i18n/lazy", () => ({ default: {} }));

vi.mock("../../lib/orderPdf", () => ({
  buildReceiptPdf: mocks.buildReceiptPdf,
  isStaleBuildError: mocks.isStaleBuildError,
}));

vi.mock("../../lib/savePdf", () => ({
  savePdf: mocks.savePdf,
}));

vi.mock("../../lib/toastStore", () => ({
  showToast: mocks.showToast,
}));

vi.mock("react-redux", () => ({
  useSelector: () => ({ accountMode: "CONSUMER" }),
}));

vi.mock("qrcode", () => ({
  default: { toDataURL: vi.fn(async () => "data:image/png;base64,test") },
}));

describe("customer workspace purchases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchProduct.mockRejectedValue({ response: { status: 404 } });
    mocks.fetchStore.mockResolvedValue(null);
    mocks.buildReceiptPdf.mockResolvedValue({
      doc: {},
      filename: "receipt.pdf",
    });
    mocks.savePdf.mockResolvedValue("saved");
    mocks.isStaleBuildError.mockReturnValue(false);
  });

  it("loads only the signed-in buyer's orders and explains an empty account", async () => {
    vi.mocked(http.get).mockResolvedValue({
      data: { data: [], page: 1, pageSize: 20, totalCount: 0 },
    } as never);

    render(
      <MemoryRouter>
        <CustomerWorkspaceOrders />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("customerWorkspace.ordersEmptyTitle"),
    ).toBeTruthy();
    expect(
      await screen.findByText("customerWorkspace.ordersEmpty"),
    ).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith(
      "/orders/mine",
      expect.objectContaining({
        params: { page: 1, pageSize: 20 },
      }),
    );
  });

  it("shows order-card skeletons instead of visible loading text", () => {
    vi.mocked(http.get).mockReturnValue(new Promise(() => {}) as never);

    const { container } = render(
      <MemoryRouter>
        <CustomerWorkspaceOrders />
      </MemoryRouter>,
    );

    expect(container.querySelectorAll(".customerOrderSkeleton")).toHaveLength(
      3,
    );
    expect(screen.getByRole("status").getAttribute("aria-label")).toBe(
      "customerWorkspace.ordersLoading",
    );
    expect(screen.queryByText("customerWorkspace.ordersLoading")).toBeNull();
  });

  it("shows buyer-safe order details and downloads a PDF receipt", async () => {
    const signature = "5abc123456789signature";
    vi.mocked(http.get).mockResolvedValue({
      data: {
        data: [
          {
            id: 41,
            type: "PURCHASE",
            items: [
              {
                productId: 7,
                title: "Ceramic cup",
                quantity: 2,
                unitPriceUsdc: 5,
                productImage: "https://images.example/cup.jpg",
                productHref: "/product/7",
              },
            ],
            totalAmount: "10.00",
            paymentMethod: "USDC",
            paymentChain: "solana",
            txSignature: signature,
            storeName: "Habix Market",
            deliveryLocation: {
              address: "12 Market Street",
              city: "Nairobi",
              province: null,
              country: "Kenya",
            },
            status: "PLACED",
            createdAt: "2026-03-01T10:00:00.000Z",
            deliveredAt: null,
            tickets: [],
          },
        ],
        page: 1,
        pageSize: 20,
        totalCount: 1,
      },
    } as never);

    render(
      <MemoryRouter>
        <CustomerWorkspaceOrders />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Habix Market")).toBeTruthy();
    expect(screen.getByText("12 Market Street, Nairobi, Kenya")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: signature }).getAttribute("href"),
    ).toContain(signature);
    const viewProductLink = screen.getByRole("link", {
      name: "Ceramic cup: customerWorkspace.viewProduct",
    });
    expect(viewProductLink.getAttribute("href")).toBe("/product/7");
    expect(viewProductLink.querySelector("img")?.getAttribute("src")).toBe(
      "https://images.example/cup.jpg",
    );
    const viewProductButton = screen.getByRole("link", {
      name: "customerWorkspace.viewProduct",
    });
    expect(viewProductButton.getAttribute("href")).toBe("/product/7");
    expect(viewProductButton.className).toContain("customerOrderProductLink");

    fireEvent.click(
      screen.getByRole("button", {
        name: "customerWorkspace.downloadReceipt",
      }),
    );

    await waitFor(() =>
      expect(mocks.savePdf).toHaveBeenCalledWith({}, "receipt.pdf"),
    );
    expect(mocks.buildReceiptPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 41,
        txSignature: signature,
        items: [{ title: "Ceramic cup", quantity: 2, unitPriceUsdc: 5 }],
        customer: expect.objectContaining({
          address: "12 Market Street",
          city: "Nairobi",
        }),
        totals: { subtotal: 10, vat: 1.6, fee: 0.16, total: 11.76 },
      }),
    );
  });

  it("loads a public product image and link when older order data omits them", async () => {
    vi.mocked(http.get).mockResolvedValue({
      data: {
        data: [
          {
            id: 43,
            type: "PURCHASE",
            items: [{ productId: 479, title: "Cola", quantity: 1 }],
            totalAmount: "2.14",
            paymentMethod: "USDC",
            paymentChain: "solana",
            txSignature: null,
            storeName: null,
            deliveryLocation: null,
            status: "PLACED",
            createdAt: "2026-03-01T10:00:00.000Z",
            deliveredAt: null,
            tickets: [],
          },
        ],
        page: 1,
        pageSize: 20,
        totalCount: 1,
      },
    } as never);
    mocks.fetchProduct.mockResolvedValue({
      id: 479,
      title: "Cola",
      price: 2.14,
      img: "https://images.example/cola.jpg",
      tenantSlug: "habix",
    });
    mocks.fetchStore.mockResolvedValue({
      id: 8,
      tenantSlug: "habix",
      name: "Habix Market",
    });

    const { container } = render(
      <MemoryRouter>
        <CustomerWorkspaceOrders />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        container
          .querySelector(".customerOrderProductImage img")
          ?.getAttribute("src"),
      ).toBe("https://images.example/cola.jpg");
    });
    expect(mocks.fetchProduct).toHaveBeenCalledWith(
      479,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await screen.findByText("Habix Market")).toBeTruthy();
    expect(mocks.fetchStore).toHaveBeenCalledWith("habix");
    expect(
      screen
        .getByRole("link", { name: "customerWorkspace.viewProduct" })
        .getAttribute("href"),
    ).toBe("/product/479");
  });

  it("does not link to private or unavailable products", async () => {
    vi.mocked(http.get).mockResolvedValue({
      data: {
        data: [
          {
            id: 44,
            type: "PURCHASE",
            items: [{ productId: 480, title: "Private item", quantity: 1 }],
            totalAmount: "2.14",
            paymentMethod: "USDC",
            paymentChain: "solana",
            txSignature: null,
            storeName: null,
            deliveryLocation: null,
            status: "PLACED",
            createdAt: "2026-03-01T10:00:00.000Z",
            deliveredAt: null,
            tickets: [],
          },
        ],
        page: 1,
        pageSize: 20,
        totalCount: 1,
      },
    } as never);

    render(
      <MemoryRouter>
        <CustomerWorkspaceOrders />
      </MemoryRouter>,
    );

    await waitFor(() => expect(mocks.fetchProduct).toHaveBeenCalled());
    expect(
      screen.queryByRole("link", { name: "customerWorkspace.viewProduct" }),
    ).toBeNull();
  });

  it("does not render a delivery location when none was saved", async () => {
    vi.mocked(http.get).mockResolvedValue({
      data: {
        data: [
          {
            id: 42,
            type: "PURCHASE",
            items: [{ title: "Notebook", quantity: 1, unitPriceUsdc: 3 }],
            totalAmount: "3.00",
            paymentMethod: "USDC",
            paymentChain: "solana",
            txSignature: null,
            storeName: "Paper Store",
            deliveryLocation: null,
            status: "PLACED",
            createdAt: "2026-03-01T10:00:00.000Z",
            deliveredAt: null,
            tickets: [],
          },
        ],
        page: 1,
        pageSize: 20,
        totalCount: 1,
      },
    } as never);

    render(
      <MemoryRouter>
        <CustomerWorkspaceOrders />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Paper Store")).toBeTruthy();
    expect(screen.queryByText("customerWorkspace.deliveryLocation")).toBeNull();
  });

  it("shows owner ticket codes and requests the private buyer ticket endpoint", async () => {
    vi.mocked(http.get).mockResolvedValue({
      data: {
        data: [
          {
            id: "ticket-1",
            code: "private-ticket-code",
            productTitle: "Opening night",
            eventDate: "2026-12-20T00:00:00.000Z",
            admissionKind: null,
            seat: null,
            status: "VALID",
          },
        ],
        page: 1,
        pageSize: 20,
        totalCount: 1,
      },
    } as never);

    render(<CustomerWorkspaceTickets />);

    expect(await screen.findByText("Opening night")).toBeTruthy();
    expect(await screen.findByText("private-ticket-code")).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith(
      "/tickets/mine",
      expect.objectContaining({
        params: { page: 1, pageSize: 20 },
      }),
    );
  });

  it("provides private Orders and Tickets navigation only in the signed-in workspace", () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/account/customer"]}>
        <Routes>
          <Route path="/account/customer" element={<CustomerWorkspace />}>
            <Route path="orders" element={<div />} />
            <Route path="tickets" element={<div />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("link", { name: "customerWorkspace.ordersTab" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "customerWorkspace.ticketsTab" }),
    ).toBeTruthy();

    unmount();
    render(
      <MemoryRouter initialEntries={["/customer-workspace-preview"]}>
        <Routes>
          <Route
            path="/customer-workspace-preview"
            element={<CustomerWorkspace previewMode />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.queryByRole("link", { name: "customerWorkspace.ordersTab" }),
    ).toBeNull();
    expect(
      screen.queryByRole("link", { name: "customerWorkspace.ticketsTab" }),
    ).toBeNull();
  });
});
