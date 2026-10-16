import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import FeePaymentCheckoutShell from "./FeePaymentCheckoutShell";

function renderShell(
  overrides: Partial<React.ComponentProps<typeof FeePaymentCheckoutShell>> = {},
) {
  const props = {
    titleId: "checkout-title",
    paymentModeName: "checkout-mode",
    statusLabel: "Advertising",
    statusValue: "October",
    paymentMode: "wallet" as const,
    setPaymentMode: vi.fn(),
    error: null,
    busy: false,
    processing: null,
    onClose: vi.fn(),
    pay: vi.fn(),
    paymentLabel: "Pay 5 USDC",
    children: <p>Fee summary</p>,
    ...overrides,
  };
  return { ...render(<FeePaymentCheckoutShell {...props} />), props };
}

describe("FeePaymentCheckoutShell", () => {
  it("renders shared checkout status, fee content, and payment modes", () => {
    renderShell();

    expect(screen.getByText("WRHSE Payment Checkout")).toBeVisible();
    expect(screen.getByText("Advertising")).toBeVisible();
    expect(screen.getByText("October")).toBeVisible();
    expect(screen.getByText("Fee summary")).toBeVisible();
    expect(
      screen.getByRole("radio", { name: "Connected wallet" }),
    ).toBeChecked();
    expect(
      screen.getByRole("radio", { name: "Scan to pay" }),
    ).not.toBeChecked();
  });

  it("forwards payment-mode changes and displays payment errors", () => {
    const { props } = renderShell({ error: "Payment service unavailable." });

    fireEvent.click(screen.getByRole("radio", { name: "Scan to pay" }));

    expect(props.setPaymentMode).toHaveBeenCalledWith("scan");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Payment service unavailable.",
    );
  });

  it("requires a wallet for wallet payment but allows scan payment without one", () => {
    const { rerender } = renderShell({ requireWalletForPay: true });

    expect(
      screen.getByText("Connect your Solana wallet first, then pay."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Pay 5 USDC" })).toBeDisabled();

    rerender(
      <FeePaymentCheckoutShell
        titleId="checkout-title"
        paymentModeName="checkout-mode"
        statusLabel="Advertising"
        statusValue="October"
        paymentMode="scan"
        setPaymentMode={vi.fn()}
        error={null}
        busy={false}
        processing={null}
        onClose={vi.fn()}
        pay={vi.fn()}
        paymentLabel="Scan to pay"
        requireWalletForPay
      >
        <p>Fee summary</p>
      </FeePaymentCheckoutShell>,
    );

    expect(
      screen.queryByText("Connect your Solana wallet first, then pay."),
    ).toBeNull();
    expect(screen.getByRole("button", { name: "Scan to pay" })).toBeEnabled();
  });
});
