import { act, fireEvent, render, screen } from "@testing-library/react";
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
      screen.getByRole("button", { name: "Clear stuck payment" }),
    );
    expect(props.onRecoverPendingEvmPayment).toHaveBeenCalledOnce();
    expect(props.onCancelPendingEvmPayment).toHaveBeenCalledOnce();
    expect(
      screen.getByText(/server quote may remain open until it expires/),
    ).toBeInTheDocument();

    rerender(<CartMethodStep {...props} canCancelPendingEvmPayment={false} />);
    expect(
      screen.queryByRole("button", { name: "Clear stuck payment" }),
    ).toBeNull();
    expect(screen.getByText(/cannot be cancelled here/)).toBeInTheDocument();
  });

  it("shows the clear button when a stuck attempt is saved and checkout has no other error", () => {
    render(
      <CartMethodStep
        {...props}
        error={null}
        pendingEvmPaymentActions
        canCancelPendingEvmPayment
      />,
    );
    expect(
      screen.getByRole("button", { name: "Clear stuck payment" }),
    ).toBeEnabled();
    expect(screen.getByText(/blocking checkout/)).toBeInTheDocument();
  });

  it("allows Next to explain when a wallet is not connected", () => {
    const handleNext = vi.fn();
    render(
      <CartMethodStep
        {...props}
        walletAddress={null}
        handleNext={handleNext}
      />,
    );

    const next = screen.getByRole("button", { name: "Next" });
    expect(next).toBeEnabled();
    fireEvent.click(next);
    expect(handleNext).toHaveBeenCalledOnce();
  });

  it("shows progress while the next checkout step is being checked", async () => {
    let resolveNext!: () => void;
    const handleNext = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveNext = resolve;
        }),
    );
    render(<CartMethodStep {...props} handleNext={handleNext} />);

    const next = screen.getByRole("button", { name: "Next" });
    fireEvent.click(next);
    expect(next).toHaveAttribute("aria-busy", "true");
    expect(next.querySelector(".MuiCircularProgress-root")).toBeInTheDocument();

    await act(async () => resolveNext());
    expect(next).toHaveAttribute("aria-busy", "false");
  });
});
