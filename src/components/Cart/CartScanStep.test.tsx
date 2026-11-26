import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CartScanStep from "./CartScanStep";
import type { PendingCheckoutScan } from "../../lib/checkoutScan";

const mocks = vi.hoisted(() => ({ toDataURL: vi.fn() }));
vi.mock("qrcode", () => ({ default: { toDataURL: mocks.toDataURL } }));

const scan = (): PendingCheckoutScan & { qrUrl: string } => ({
  intentId: "intent",
  checkoutToken: "token",
  paymentMethod: "USDC",
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  quote: null,
  qrUrl:
    "solana:https://payments.test/api/webthree/solana-pay/intent?method=USDC",
  order: {
    intentId: "intent",
    checkoutToken: "token",
    orderId: "intent",
    date: new Date().toISOString(),
    paymentMethod: "USDC",
    customer: {},
    items: [],
    totals: { subtotal: 10, vat: 1.6, fee: 0.16, total: 11.76 },
  },
});
const callbacks = () => ({
  onClose: vi.fn(),
  onNewCode: vi.fn(),
  onRecheck: vi.fn(),
});
beforeEach(() => {
  vi.resetAllMocks();
  mocks.toDataURL.mockResolvedValue("data:image/png;base64,cXI=");
});
afterEach(() => vi.useRealTimers());

describe("CartScanStep", () => {
  it("renders the exact payment URL and amount, and offers a new code at once", async () => {
    render(
      <CartScanStep
        scan={scan()}
        waiting
        loading
        error={null}
        {...callbacks()}
      />,
    );
    expect(
      await screen.findByAltText("Scan to pay 11.76 USDC"),
    ).toHaveAttribute("src", "data:image/png;base64,cXI=");
    expect(mocks.toDataURL).toHaveBeenCalledWith(
      expect.stringContaining("method=USDC"),
      expect.objectContaining({ width: 280, margin: 4 }),
    );
    // Regression: a new QR must not wait for the old one to expire.
    expect(screen.getByRole("button", { name: "New QR code" })).toBeEnabled();
    expect(screen.getByRole("status")).toHaveTextContent("Waiting for payment");
  });
  it("removes an expired QR and permits a guarded replacement check", async () => {
    vi.useFakeTimers();
    const pending = scan();
    const handlers = callbacks();
    render(
      <CartScanStep
        scan={pending}
        waiting
        loading
        error={null}
        {...handlers}
      />,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(screen.getByAltText("Scan to pay 11.76 USDC")).toBeVisible();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(61_000);
    });
    expect(
      screen.queryByAltText("Scan to pay 11.76 USDC"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("This QR code has expired.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "New QR code" }));
    expect(handlers.onNewCode).toHaveBeenCalledOnce();
  });
  it("retries the guarded release by itself once expired, only when asked to", async () => {
    vi.useFakeTimers();
    const handlers = callbacks();
    const { unmount } = render(
      <CartScanStep
        scan={scan()}
        waiting
        loading={false}
        error={null}
        autoReleaseMs={20_000}
        {...handlers}
      />,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(55_000);
    });
    expect(handlers.onNewCode, "not before expiry").not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000);
    });
    expect(screen.getByText("This QR code has expired.")).toBeVisible();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });
    expect(handlers.onNewCode).toHaveBeenCalledOnce();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(40_000);
    });
    expect(handlers.onNewCode).toHaveBeenCalledTimes(3);
    unmount();

    const quiet = callbacks();
    render(
      <CartScanStep
        scan={scan()}
        waiting={false}
        loading={false}
        error={null}
        {...quiet}
      />,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200_000);
    });
    expect(
      quiet.onNewCode,
      "fee and donation dialogs never auto-start a payment",
    ).not.toHaveBeenCalled();
  });
  it("keeps Close available while a phone payment is being watched", () => {
    const handlers = callbacks();
    render(
      <CartScanStep scan={scan()} waiting loading error={null} {...handlers} />,
    );
    // The header's close icon and the footer's Close button both just close.
    const closes = screen.getAllByRole("button", { name: "Close" });
    fireEvent.click(closes[closes.length - 1]);
    expect(handlers.onClose).toHaveBeenCalledOnce();
  });
  it("shows a selectable payment link if QR rendering fails and allows rechecking", async () => {
    mocks.toDataURL.mockRejectedValue(new Error("canvas failed"));
    const handlers = callbacks();
    render(
      <CartScanStep
        scan={scan()}
        waiting={false}
        loading={false}
        error="Please recheck payment."
        {...handlers}
      />,
    );
    const link = await screen.findByRole("textbox", {
      name: "Solana Pay payment link",
    });
    expect(link).toHaveValue(scan().qrUrl);
    fireEvent.focus(link);
    fireEvent.click(screen.getByRole("button", { name: "Recheck payment" }));
    expect(handlers.onRecheck).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Please recheck payment.",
    );
  });

  it("labels a failed WalletConnect QR fallback as a pairing URI", async () => {
    mocks.toDataURL.mockRejectedValue(new Error("canvas failed"));
    render(
      <CartScanStep
        scan={{ ...scan(), qrUrl: "wc:pairing-topic@2?relay-protocol=irn" }}
        waiting={true}
        loading={false}
        error={null}
        onClose={vi.fn()}
        onNewCode={vi.fn()}
        onRecheck={vi.fn()}
      />,
    );

    expect(
      await screen.findByRole("textbox", {
        name: "WalletConnect pairing URI",
      }),
    ).toHaveValue("wc:pairing-topic@2?relay-protocol=irn");
  });
});

describe("CartScanStep Arc cancellation", () => {
  it("shows a cancelled QR state and labels the immediate replacement action", () => {
    render(
      <CartScanStep
        scan={scan()}
        waiting={false}
        loading={false}
        error={null}
        cancelled
        newCodeText="Cancel QR & start a new one"
        {...callbacks()}
      />,
    );
    expect(screen.queryByAltText("Scan to pay 11.76 USDC")).toBeNull();
    expect(
      screen.getByText(
        "This QR was cancelled. Start a new QR code to continue.",
        { selector: "p" },
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Cancel QR & start a new one" }),
    ).toBeEnabled();
  });
});

describe("CartScanStep cancel payment", () => {
  it("offers Cancel payment before the code expires, where the flow supports it", () => {
    const onCancelPayment = vi.fn();
    render(
      <CartScanStep
        scan={scan()}
        waiting
        loading
        error={null}
        {...callbacks()}
        onCancelPayment={onCancelPayment}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel payment" }));
    expect(onCancelPayment).toHaveBeenCalledOnce();
  });
  it("shows no Cancel payment button when the flow cannot cancel", () => {
    render(
      <CartScanStep
        scan={scan()}
        waiting
        loading
        error={null}
        {...callbacks()}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Cancel payment" }),
    ).not.toBeInTheDocument();
  });
});
