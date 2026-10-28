import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithQueryClient } from "../../test/renderWithQueryClient";
import userEvent from "@testing-library/user-event";
import OrdersList from "./OrdersList";

// Throws when a lookup misses so the failure names the row.
function requiredElement<T extends Element>(el: T | null, what: string): T {
  if (!el) throw new Error(`Expected ${what} to exist`);
  return el;
}

const mocks = vi.hoisted(() => ({
  fetchMyOrders: vi.fn(),
  collectOrder: vi.fn(),
  archiveDeliveredOrders: vi.fn(),
  restoreArchivedOrders: vi.fn(),
  resolveOversoldOrder: vi.fn(),
  markOrdersSeen: vi.fn(),
  selectCurrentUser: vi.fn(),
  setSearchParams: vi.fn(),
  isScanSupported: true,
  teamAccess: false,
}));

vi.mock("./StoreSessionContext", () => ({
  useOptionalStoreSession: () => ({
    tenantSlug: "assigned-store",
    teamAccess: mocks.teamAccess,
  }),
}));

vi.mock("../../api/storeApi", () => ({
  fetchMyOrders: mocks.fetchMyOrders,
  collectOrder: mocks.collectOrder,
  archiveDeliveredOrders: mocks.archiveDeliveredOrders,
  restoreArchivedOrders: mocks.restoreArchivedOrders,
  resolveOversoldOrder: mocks.resolveOversoldOrder,
}));

vi.mock("../../lib/orderNotifications", () => ({
  markOrdersSeen: mocks.markOrdersSeen,
}));

vi.mock("../../redux/authSlice", () => ({
  selectCurrentUser: mocks.selectCurrentUser,
}));

vi.mock("../../components/TicketScanner/TicketScanner", () => ({
  default: ({
    open,
    onDetected,
    onClose,
  }: {
    open: boolean;
    onDetected: (code: string) => void;
    onClose: () => void;
  }) =>
    open ? (
      <div role="dialog" aria-label="Scanner">
        <button onClick={() => onDetected("scanned-code")}>
          Use scanned code
        </button>
        <button onClick={onClose}>Close scanner</button>
      </div>
    ) : null,
  isScanSupported: mocks.isScanSupported,
}));

vi.mock("../../components/ConfirmDialog/ConfirmDialog", () => ({
  default: ({
    open,
    title,
    confirmLabel,
    onConfirm,
    onClose,
    busy,
    children,
  }: {
    open: boolean;
    title: string;
    confirmLabel: string;
    onConfirm: () => void;
    onClose: () => void;
    busy: boolean;
    children?: React.ReactNode;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        <p>{title}</p>
        {children}
        <button onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </button>
        <button onClick={onClose}>Cancel</button>
      </div>
    ) : null,
}));

vi.mock("./ListPager", () => ({
  default: ({
    page,
    totalCount,
    onChange,
    disabled,
  }: {
    page: number;
    totalCount: number;
    onChange: (page: number) => void;
    disabled: boolean;
  }) => (
    <div>
      <span>
        Page {page} of {totalCount}
      </span>
      <button onClick={() => onChange(page + 1)} disabled={disabled}>
        Next page
      </button>
    </div>
  ),
}));

vi.mock("react-redux", () => ({
  useSelector: () => mocks.selectCurrentUser(),
}));

vi.mock("react-router-dom", () => ({
  useSearchParams: () => [new URLSearchParams(), mocks.setSearchParams],
}));

const orders = [
  {
    id: "order-1",
    externalOrderId: "ORD-1001",
    createdAt: "2026-09-20T10:00:00.000Z",
    status: "PLACED",
    customerName: "Amina",
    customerEmail: "amina@example.com",
    deliveryAddress: "1 Main St",
    deliveryCity: "Nairobi",
    deliveryProvince: "Nairobi",
    deliveryCountry: "KE",
    totalAmount: 12.5,
    txSignature: "5".repeat(70),
    items: [{ quantity: 2, title: "Pass", productId: 7 }],
  },
];

describe("OrdersList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.teamAccess = false;
    mocks.selectCurrentUser.mockReturnValue({ id: "merchant-1" });
    mocks.fetchMyOrders.mockResolvedValue({ orders, totalCount: 1 });
    mocks.collectOrder.mockResolvedValue({
      externalOrderId: "ORD-1001",
      customerName: "Amina",
      items: orders[0].items,
    });
    mocks.archiveDeliveredOrders.mockResolvedValue({});
    mocks.resolveOversoldOrder.mockResolvedValue({});
  });

  it("scopes teammates to their assigned store and hides owner operations", async () => {
    mocks.teamAccess = true;
    mocks.fetchMyOrders.mockResolvedValue({
      orders: [{ ...orders[0], oversoldAt: "2026-10-01", oversoldItems: [] }],
      totalCount: 1,
    });
    renderWithQueryClient(<OrdersList />);
    await screen.findByText("Amina");
    expect(mocks.fetchMyOrders).toHaveBeenCalledWith(
      expect.objectContaining({ teamTenantSlug: "assigned-store" }),
      expect.anything(),
    );
    expect(
      screen.queryByRole("button", {
        name: /Clear delivered|Restore all|Fulfilled|Refunded/,
      }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Collect" })).toBeInTheDocument();
  });

  it("shows scanner attribution in the Assigned Work orders table", async () => {
    mocks.teamAccess = true;
    mocks.fetchMyOrders.mockResolvedValue({
      orders: [
        {
          ...orders[0],
          status: "DELIVERED",
          scannedBy: "Amina Staff",
        },
      ],
      totalCount: 1,
    });
    renderWithQueryClient(<OrdersList />);
    expect(await screen.findByText("Amina Staff")).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Scanned by" }),
    ).toBeInTheDocument();
  });

  it("loads orders, shows customer/order data, and marks the account badge seen", async () => {
    renderWithQueryClient(<OrdersList />);
    expect(await screen.findByText("ORD-1001")).toBeInTheDocument();
    expect(
      screen.queryByRole("columnheader", { name: "Scanned by" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Amina")).toBeInTheDocument();
    expect(screen.getByText("2× Pass")).toBeInTheDocument();
    expect(screen.getByText("$12.50")).toBeInTheDocument();

    expect(mocks.fetchMyOrders).toHaveBeenCalledWith(
      { status: undefined, page: 1, pageSize: 10, search: "", archived: false },
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(mocks.markOrdersSeen).toHaveBeenCalledWith("merchant-1");
  });

  it("shows a donation as a donation, not as an unnamed product line", async () => {
    mocks.fetchMyOrders.mockResolvedValue({
      orders: [
        {
          ...orders[0],
          id: "order-2",
          type: "DONATION",
          status: "DELIVERED",
          items: [{ type: "donation", storeId: 4, amountUsdc: 5 }],
        },
      ],
      totalCount: 1,
    });
    renderWithQueryClient(<OrdersList />);
    expect(await screen.findByText("Donation of $5")).toBeInTheDocument();
    expect(screen.getByText("Donation")).toBeInTheDocument();
    expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
  });

  it("collects a typed order code and shows the result", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<OrdersList />);

    const input = await screen.findByLabelText("Collect an order");
    await user.type(input, "receipt-code");
    await user.click(screen.getByRole("button", { name: "Collect" }));

    await waitFor(() =>
      expect(mocks.collectOrder).toHaveBeenCalledWith("receipt-code"),
    );
    expect(await screen.findByText("Collected")).toBeInTheDocument();
    expect(screen.getByText("ORD-1001")).toBeInTheDocument();
  });

  it("browses archives and restores only after confirmation", async () => {
    const user = userEvent.setup();
    mocks.restoreArchivedOrders.mockResolvedValue(1);
    renderWithQueryClient(<OrdersList />);
    await screen.findByText("ORD-1001");
    await user.click(screen.getByRole("button", { name: "Archived" }));
    await waitFor(() =>
      expect(mocks.fetchMyOrders).toHaveBeenLastCalledWith(
        expect.objectContaining({ archived: true, page: 1 }),
        expect.anything(),
      ),
    );
    await user.click(
      screen.getByRole("button", { name: "Restore all archived" }),
    );
    expect(mocks.restoreArchivedOrders).not.toHaveBeenCalled();
    await user.click(
      within(
        screen.getByRole("dialog", { name: "Restore all archived orders?" }),
      ).getByRole("button", { name: "Restore all archived" }),
    );
    await waitFor(() =>
      expect(mocks.restoreArchivedOrders).toHaveBeenCalledTimes(1),
    );
    expect(mocks.archiveDeliveredOrders).not.toHaveBeenCalled();
  });

  it("handles already-collected and invalid collection codes", async () => {
    const user = userEvent.setup();
    mocks.collectOrder.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: "Already collected", data: orders[0] },
      },
    });
    renderWithQueryClient(<OrdersList />);

    const input = await screen.findByLabelText("Collect an order");
    await user.type(input, "old-code");
    await user.click(screen.getByRole("button", { name: "Collect" }));
    expect(
      await screen.findByText("Already collected", { selector: "strong" }),
    ).toBeInTheDocument();

    mocks.collectOrder.mockRejectedValueOnce({
      response: {
        status: 404,
        data: { message: "Not a valid collection code." },
      },
    });
    await user.clear(input);
    await user.type(input, "bad-code");
    await user.click(screen.getByRole("button", { name: "Collect" }));
    expect(await screen.findByText("Not valid")).toBeInTheDocument();
  });

  it("opens the scanner and uses its detected code", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<OrdersList />);
    await screen.findByText("ORD-1001");

    await user.click(screen.getByRole("button", { name: "Scan" }));
    expect(screen.getByRole("dialog", { name: "Scanner" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Use scanned code" }));

    await waitFor(() =>
      expect(mocks.collectOrder).toHaveBeenCalledWith("scanned-code"),
    );
  });

  it("clears delivered orders only after confirmation", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<OrdersList />);
    await screen.findByText("ORD-1001");

    await user.click(screen.getByRole("button", { name: "Clear delivered" }));
    expect(
      screen.getByRole("dialog", { name: "Clear delivered orders?" }),
    ).toBeInTheDocument();
    expect(mocks.archiveDeliveredOrders).not.toHaveBeenCalled();

    await user.click(
      within(
        screen.getByRole("dialog", { name: "Clear delivered orders?" }),
      ).getByRole("button", { name: "Clear delivered" }),
    );
    await waitFor(() =>
      expect(mocks.archiveDeliveredOrders).toHaveBeenCalledTimes(1),
    );
  });

  it("shows placed orders without a manual delivery action", async () => {
    renderWithQueryClient(<OrdersList />);
    await screen.findByText("ORD-1001");

    const row = requiredElement(
      screen.getByText("ORD-1001").closest("tr"),
      "the ORD-1001 row",
    );
    expect(within(row).getByText("Placed")).toBeInTheDocument();
    expect(within(row).queryByRole("button")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /mark.*delivered/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: "Mark order as delivered?" }),
    ).not.toBeInTheDocument();
  });

  it("surfaces load failures instead of leaving an endless spinner", async () => {
    mocks.fetchMyOrders.mockRejectedValueOnce(new Error("Orders unavailable"));
    renderWithQueryClient(<OrdersList />);
    expect(await screen.findByText("Orders unavailable")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("marks the previous page as updating while the next one loads", async () => {
    const user = userEvent.setup();
    let resolvePage2!: (value: unknown) => void;
    mocks.fetchMyOrders.mockImplementation(({ page }) =>
      page === 1
        ? Promise.resolve({ orders, totalCount: 20 })
        : new Promise((resolve) => {
            resolvePage2 = resolve;
          }),
    );
    renderWithQueryClient(<OrdersList />);
    await screen.findByText("ORD-1001");

    await user.click(screen.getByRole("button", { name: "Next page" }));

    expect(await screen.findByText("Updating orders")).toBeInTheDocument();
    expect(screen.getByText("ORD-1001")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();

    resolvePage2({
      orders: [{ ...orders[0], id: "order-2", externalOrderId: "ORD-1002" }],
      totalCount: 20,
    });

    expect(await screen.findByText("ORD-1002")).toBeInTheDocument();
    expect(screen.queryByText("Updating orders")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();
  });

  describe("oversold orders", () => {
    const oversold = {
      ...orders[0],
      id: 42,
      externalOrderId: "ORD-OVER",
      oversoldAt: "2026-10-02T10:00:00.000Z",
      oversoldItems: [
        { productId: 7, title: "Pass", ordered: 2, available: 1 },
      ],
    };

    it("flags an unresolved oversold order with what was short", async () => {
      mocks.fetchMyOrders.mockResolvedValue({
        orders: [oversold],
        totalCount: 1,
      });
      renderWithQueryClient(<OrdersList />);
      const row = requiredElement(
        (await screen.findByText("ORD-OVER")).closest("tr"),
        "the ORD-OVER row",
      );
      expect(within(row).getByText("Oversold")).toBeInTheDocument();
      expect(
        within(row).getByText("Paid for 2× Pass, 1 left"),
      ).toBeInTheDocument();
    });

    it("records a refund with its signature only after confirmation", async () => {
      const user = userEvent.setup();
      mocks.fetchMyOrders.mockResolvedValue({
        orders: [oversold],
        totalCount: 1,
      });
      renderWithQueryClient(<OrdersList />);
      const row = requiredElement(
        (await screen.findByText("ORD-OVER")).closest("tr"),
        "the ORD-OVER row",
      );

      await user.click(within(row).getByRole("button", { name: "Refunded" }));
      const dialog = screen.getByRole("dialog", { name: "Mark as refunded?" });
      expect(mocks.resolveOversoldOrder).not.toHaveBeenCalled();
      await user.type(
        within(dialog).getByLabelText(
          "Refund transaction signature (optional)",
        ),
        "  5refundSig  ",
      );
      await user.click(
        within(dialog).getByRole("button", { name: "Mark refunded" }),
      );

      await waitFor(() =>
        expect(mocks.resolveOversoldOrder).toHaveBeenCalledWith(
          42,
          "REFUNDED",
          "5refundSig",
        ),
      );
    });

    it("shows a resolved one as a record, with no actions", async () => {
      mocks.fetchMyOrders.mockResolvedValue({
        orders: [
          {
            ...oversold,
            oversoldResolvedAt: "2026-10-02T11:00:00.000Z",
            oversoldResolution: "FULFILLED",
          },
        ],
        totalCount: 1,
      });
      renderWithQueryClient(<OrdersList />);
      const row = requiredElement(
        (await screen.findByText("ORD-OVER")).closest("tr"),
        "the ORD-OVER row",
      );
      expect(within(row).getByText("Oversold · fulfilled")).toBeInTheDocument();
      expect(within(row).queryByRole("button")).not.toBeInTheDocument();
    });

    it("filters to unresolved oversold orders", async () => {
      const user = userEvent.setup();
      renderWithQueryClient(<OrdersList />);
      await screen.findByText("ORD-1001");
      await user.click(screen.getByRole("button", { name: "Oversold" }));
      await waitFor(() =>
        expect(mocks.fetchMyOrders).toHaveBeenLastCalledWith(
          expect.objectContaining({ status: "OVERSOLD", page: 1 }),
          expect.anything(),
        ),
      );
    });
  });
});
