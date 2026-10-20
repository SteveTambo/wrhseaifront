import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import FeePaymentDialog from "./FeePaymentDialog";

vi.mock("../Cart/CartScanStep", () => ({
  default: ({
    confirmationText,
    error,
  }: {
    confirmationText: string;
    error: string | null;
  }) => (
    <div>
      <p>{confirmationText}</p>
      {error && <p>{error}</p>}
    </div>
  ),
}));

const onClose = vi.fn();
const onRecheck = vi.fn();
const onNewCode = vi.fn();
const onRetry = vi.fn();

function renderFeeDialog(
  props: Partial<React.ComponentProps<typeof FeePaymentDialog>> = {},
) {
  return render(
    <FeePaymentDialog
      open
      titleId="fee-payment-title"
      step="PAY"
      scan={null}
      scanWaiting={false}
      scanLoading={false}
      scanError={null}
      error={null}
      busy={false}
      pendingMessage="Payment is confirmed; retry the update."
      retryLabel="Retry update"
      scanConfirmationText="Keep this tab open."
      onClose={onClose}
      onRecheck={onRecheck}
      onNewCode={onNewCode}
      onRetry={onRetry}
      payContent={<p>Fee checkout content</p>}
      successContent={<p>Fee success content</p>}
      {...props}
    />,
  );
}

describe("FeePaymentDialog presentation states", () => {
  it("shows the fee-specific checkout content during wallet payment", () => {
    renderFeeDialog();

    expect(screen.getByText("Fee checkout content")).toBeVisible();
    expect(screen.queryByText("Fee success content")).toBeNull();
  });

  it("shows the shared scan step and prioritizes its current error", () => {
    renderFeeDialog({
      scan: {
        intentId: "fee-intent",
        paymentMethod: "USDC",
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        qrUrl: "solana:fee-intent",
        totalUsdc: 5,
        payload: {},
      },
      scanError: "Scan is still pending.",
      error: "Wallet error.",
      scanConfirmationText: "Advertising payment confirmation appears here.",
    });

    expect(
      screen.getByText("Advertising payment confirmation appears here."),
    ).toBeVisible();
    expect(screen.getByText("Scan is still pending.")).toBeVisible();
    expect(screen.queryByText("Wallet error.")).toBeNull();
  });

  it("keeps a confirmed but unapplied fee in the retry state", () => {
    renderFeeDialog({
      step: "SAVE_PENDING",
      transaction: "signature-123",
    });

    expect(screen.getByText(/Payment confirmed/)).toBeVisible();
    expect(screen.getByText(/Transaction: signature-123/)).toBeVisible();
    expect(screen.getByRole("status")).toHaveClass("feePaymentPending");
    expect(screen.getByRole("button", { name: "Retry update" })).toBeEnabled();
    expect(screen.queryByText("Fee success content")).toBeNull();
  });

  it("disables retry and close while saving a confirmed payment", () => {
    renderFeeDialog({ step: "SAVE_PENDING", busy: true });

    expect(
      document.body.querySelector(".feePaymentPendingProgress"),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Retry update in progress" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();
  });

  it("shows the fee-specific success content after the update applies", () => {
    renderFeeDialog({ step: "SUCCESS" });

    expect(screen.getByText("Fee success content")).toBeVisible();
    expect(screen.queryByText("Fee checkout content")).toBeNull();
  });

  it("forwards retry and close actions from the pending state", () => {
    renderFeeDialog({ step: "SAVE_PENDING" });

    fireEvent.click(screen.getByRole("button", { name: "Retry update" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onRetry).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
