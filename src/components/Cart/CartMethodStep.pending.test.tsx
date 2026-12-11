import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CartMethodStep from "./CartMethodStep";

const props = {
  walletAddress: "0x1111111111111111111111111111111111111111",
  products: [],
  availablePaymentMethods: ["USDC" as const],
  paymentMethod: "USDC" as const,
  setPaymentMethod: vi.fn(),
  error: "The previous payment is still active.",
  handleClose: vi.fn(),
  handleNext: vi.fn(),
  scanAvailable: false,
  paymentMode: "wallet" as const,
  setPaymentMode: vi.fn(),
  pendingEvmPaymentActions: true,
  onRecoverPendingEvmPayment: vi.fn(),
  onCancelPendingEvmPayment: vi.fn(async () => true),
};

describe("CartMethodStep pending EVM payment actions", () => {
  it("offers recovery and only offers cancellation for a provably unsent attempt", () => {
    const { rerender } = render(
      <CartMethodStep {...props} canCancelPendingEvmPayment />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Recover payment" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Cancel unsent payment" }),
    );
    expect(props.onRecoverPendingEvmPayment).toHaveBeenCalledOnce();
    expect(props.onCancelPendingEvmPayment).toHaveBeenCalledOnce();
    expect(
      screen.getByText(/server quote may remain open until it expires/),
    ).toBeInTheDocument();

    rerender(<CartMethodStep {...props} canCancelPendingEvmPayment={false} />);
    expect(
      screen.queryByRole("button", { name: "Cancel unsent payment" }),
    ).toBeNull();
    expect(screen.getByText(/cannot be cancelled here/)).toBeInTheDocument();
  });
});
