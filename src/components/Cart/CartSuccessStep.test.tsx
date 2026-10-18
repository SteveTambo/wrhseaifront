import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import CartSuccessStep from "./CartSuccessStep";
import type { CompletedOrder } from "../../hooks/payment/types";

type Props = React.ComponentProps<typeof CartSuccessStep>;
type Order = CompletedOrder;
type OrderItem = Order["items"][number];

const item = (title: string, eventStage: string | null): OrderItem => ({
  productId: title,
  title,
  eventStage,
  quantity: 1,
  unitPriceUsdc: 10,
});

const order = (overrides: Partial<Order> = {}): Order => ({
  intentId: "intent-1",
  checkoutToken: "token-1",
  orderId: "order-1",
  date: new Date("2026-09-20T10:00:00Z"),
  paymentMethod: "USDC",
  txSignature: "sig-123",
  walletAddress: "wallet-1",
  customer: { email: "buyer@example.com" },
  items: [],
  totals: { subtotal: 0, vat: 0, fee: 0, total: 0 },
  ...overrides,
});

const baseProps: Props = {
  orderRecordFailed: false,
  ticketPdfFailed: false,
  completedOrder: null,
  recordingOrder: false,
  mustDownloadFirst: false,
  handleClose: vi.fn(),
  customer: { email: "buyer@example.com" },
  txSignature: "sig-123",
  retrySaveOrder: vi.fn(),
  hasTickets: false,
  hasProducts: true,
  handleDownloadTickets: vi.fn(),
  handleDownloadReceipt: vi.fn(),
};

describe("CartSuccessStep when saving the order fails", () => {
  it("says the order saves itself and not to pay again", () => {
    render(
      <CartSuccessStep
        {...baseProps}
        orderRecordFailed
        completedOrder={order({ items: [item("Pass", "advance")] })}
      />,
    );

    expect(screen.getByText(/receipt will be emailed to/i)).toBeInTheDocument();
    expect(screen.queryByText(/receipt was sent to/i)).not.toBeInTheDocument();
    const notice = screen.getByRole("alert");
    expect(notice).toHaveTextContent(/saved automatically/i);
    expect(notice).toHaveTextContent(/receipt and ticket codes/i);
    expect(notice).toHaveTextContent(/Do not pay again/);
    expect(
      screen.getByRole("button", { name: "Try saving it now" }),
    ).toBeInTheDocument();
  });

  it("doesn't mention tickets for a product-only order", () => {
    render(
      <CartSuccessStep
        {...baseProps}
        orderRecordFailed
        completedOrder={order({ items: [item("Hoodie", null)] })}
      />,
    );

    expect(screen.getByRole("alert")).not.toHaveTextContent(/ticket/i);
  });
});

describe("CartSuccessStep when the ticket PDF can't be built", () => {
  it("points to the emailed codes and lets the buyer close", () => {
    render(
      <CartSuccessStep
        {...baseProps}
        hasTickets
        ticketPdfFailed
        completedOrder={order({
          items: [item("Pass", "advance")],
          tickets: [{ code: "c1" }],
        })}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      /admission codes are in the confirmation email to buyer@example.com/i,
    );
    expect(screen.getByRole("button", { name: "Done" })).toBeEnabled();
  });
});

describe("CartSuccessStep summary and actions", () => {
  const paidOrder = order({
    totals: { subtotal: 25, vat: 4, fee: 0.4, total: 29.4 },
    items: [item("Hoodie", null)],
    tickets: [],
  });

  it("shows the amount paid and a shortened Solscan link", () => {
    render(
      <CartSuccessStep
        {...baseProps}
        txSignature="4rtdcqoZeHpgNi7eXk2b9Lw3tPq8Zs1RmYv6NcJdA5uWfHxE2gKoP"
        completedOrder={paidOrder}
      />,
    );
    expect(screen.getByText("Amount paid").nextSibling).toHaveTextContent(
      "$29.40 USDC",
    );
    const tx = screen.getByRole("link", { name: /4rtdcq…E2gKoP/ });
    expect(tx).toHaveAttribute("href", expect.stringContaining("solscan"));
    expect(tx).toHaveAttribute("target", "_blank");
  });

  it("makes Done the primary action, above the receipt download, for a product order", () => {
    render(<CartSuccessStep {...baseProps} completedOrder={paidOrder} />);
    const buttons = screen.getAllByRole("button").filter((b) => b.textContent);
    const done = screen.getByRole("button", { name: "Done" });
    expect(done).toHaveClass("paymentDoneBtn");
    expect(buttons.indexOf(done)).toBeLessThan(
      buttons.indexOf(
        screen.getByRole("button", { name: /Download receipt copy/ }),
      ),
    );
  });

  it("makes the ticket download the primary action when there are tickets", () => {
    render(
      <CartSuccessStep
        {...baseProps}
        hasTickets
        hasProducts={false}
        completedOrder={{
          ...paidOrder,
          items: [item("Pass", "advance")],
          tickets: [{ code: "a" }, { code: "b" }],
        }}
      />,
    );
    expect(
      screen.getByRole("button", { name: /Download 2 tickets/ }),
    ).toHaveClass("paymentDoneBtn");
    expect(screen.getByRole("button", { name: "Done" })).toHaveClass(
      "paymentCancelBtn",
    );
  });
});

describe("CartSuccessStep while the order is being saved", () => {
  it("shows a progress indicator and holds the Done button", () => {
    render(
      <CartSuccessStep
        {...baseProps}
        recordingOrder
        completedOrder={order({ items: [item("Pass", "advance")] })}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      /creating your tickets/i,
    );
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Finalising…" })).toBeDisabled();
  });

  it("drops the indicator once saving finishes", () => {
    render(<CartSuccessStep {...baseProps} completedOrder={order()} />);

    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
