// @ts-nocheck
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import CartSuccessStep from "./CartSuccessStep";

const baseProps = {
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
        completedOrder={{ items: [{ title: "Pass", eventStage: "advance" }] }}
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
        completedOrder={{ items: [{ title: "Hoodie", eventStage: null }] }}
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
        completedOrder={{
          items: [{ title: "Pass", eventStage: "advance" }],
          tickets: [{ code: "c1" }],
        }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      /admission codes are in the confirmation email to buyer@example.com/i,
    );
    expect(screen.getByRole("button", { name: "Done" })).toBeEnabled();
  });
});
