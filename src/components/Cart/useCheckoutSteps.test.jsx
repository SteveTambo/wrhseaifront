import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import useCheckoutSteps from "./useCheckoutSteps";

vi.mock("../../hooks/useBackButton", () => ({ default: vi.fn() }));
vi.mock("../../hooks/useFocusTrap", () => ({ default: vi.fn() }));

/** @type {import("../../hooks/payment/types").CompletedOrder} */
const ticketOrder = {
  intentId: "intent-1",
  checkoutToken: "checkout-1",
  orderId: "order-1",
  date: new Date("2026-01-01T00:00:00Z"),
  paymentMethod: "USDC",
  txSignature: "signature-1",
  walletAddress: "wallet-1",
  customer: {},
  items: [],
  totals: { subtotal: 5, vat: 0, fee: 0, total: 5 },
  tickets: [{ id: "ticket-1" }],
};

function setup(overrides = {}) {
  const options = {
    open: true,
    setOpen: vi.fn(),
    step: "METHOD",
    setStep: vi.fn(),
    loading: false,
    recordingOrder: false,
    /** @type {import("../../hooks/payment/types").CompletedOrder|null} */
    completedOrder: null,
    ticketsDownloaded: false,
    setTicketsDownloaded: vi.fn(),
    ticketPdfFailed: false,
    setTicketPdfFailed: vi.fn(),
    setConsentAccepted: vi.fn(),
    paymentFlow: { reset: vi.fn() },
    solanaPaymentFlow: { cancelScan: vi.fn() },
    onClose: vi.fn(),
    ...overrides,
  };
  return { options, ...renderHook(() => useCheckoutSteps(options)) };
}

describe("useCheckoutSteps", () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.style.overflow = "";
  });

  it("blocks closing during payment, order recording, and required ticket download", () => {
    const { result, options, rerender } = setup({ loading: true });
    act(() => result.current.handleClose());
    expect(options.setOpen).not.toHaveBeenCalled();

    options.loading = false;
    options.recordingOrder = true;
    rerender();
    act(() => result.current.handleClose());
    expect(options.setOpen).not.toHaveBeenCalled();

    options.recordingOrder = false;
    options.completedOrder = ticketOrder;
    rerender();
    act(() => result.current.handleClose());
    expect(options.setOpen).not.toHaveBeenCalled();
  });

  it("cancels an active scan and resets checkout state after the close transition", () => {
    vi.useFakeTimers();
    const { result, options } = setup({ step: "SCAN" });
    act(() => result.current.handleClose());
    expect(options.solanaPaymentFlow.cancelScan).toHaveBeenCalledOnce();
    expect(options.setOpen).toHaveBeenCalledWith(false);
    expect(options.setStep).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(300));
    expect(options.setStep).toHaveBeenCalledWith("METHOD");
    expect(options.setConsentAccepted).toHaveBeenCalledWith(false);
    expect(options.setTicketsDownloaded).toHaveBeenCalledWith(false);
    expect(options.setTicketPdfFailed).toHaveBeenCalledWith(false);
    expect(options.paymentFlow.reset).toHaveBeenCalledOnce();
  });

  it("does not reset a checkout that was reopened before the close timer fired", () => {
    vi.useFakeTimers();
    const { result, options, rerender } = setup();
    act(() => result.current.handleClose());
    options.open = false;
    rerender();
    options.open = true;
    rerender();
    act(() => vi.advanceTimersByTime(300));
    expect(options.setStep).not.toHaveBeenCalled();
    expect(options.paymentFlow.reset).not.toHaveBeenCalled();
  });

  it("drops the pending reset when the drawer unmounts", () => {
    vi.useFakeTimers();
    const { result, options, unmount } = setup();
    act(() => result.current.handleClose());
    unmount();
    act(() => vi.advanceTimersByTime(300));
    expect(options.setStep).not.toHaveBeenCalled();
  });

  it("allows closing when ticket download failed", () => {
    const { result, options } = setup({
      completedOrder: ticketOrder,
      ticketPdfFailed: true,
    });
    act(() => result.current.handleClose());
    expect(options.setOpen).toHaveBeenCalledWith(false);
    expect(options.solanaPaymentFlow.cancelScan).not.toHaveBeenCalled();
  });

  it("routes Escape to the close callback while the drawer is inactive", () => {
    const { options } = setup({ open: false });
    act(() =>
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
    );
    expect(options.onClose).toHaveBeenCalledOnce();
  });
});
