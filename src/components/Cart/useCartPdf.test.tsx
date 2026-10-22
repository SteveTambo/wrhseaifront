import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import useCartPdf from "./useCartPdf";
import type { CompletedOrder } from "../../hooks/payment/types";

const mocks = vi.hoisted(() => ({
  isMobileBrowser: vi.fn(),
  savePdf: vi.fn(),
  showToast: vi.fn(),
  buildReceiptPdf: vi.fn(),
  buildTicketsPdf: vi.fn(),
  isStaleBuildError: vi.fn(),
  isAdmission: vi.fn(),
}));

vi.mock("../../walletProviders", () => ({
  isMobileBrowser: mocks.isMobileBrowser,
}));
vi.mock("../../lib/savePdf", () => ({ savePdf: mocks.savePdf }));
vi.mock("../../lib/toastStore", () => ({ showToast: mocks.showToast }));
vi.mock("../../lib/orderPdf", () => ({
  buildReceiptPdf: mocks.buildReceiptPdf,
  buildTicketsPdf: mocks.buildTicketsPdf,
  isStaleBuildError: mocks.isStaleBuildError,
}));
vi.mock("../../lib/cinema", () => ({ isAdmission: mocks.isAdmission }));

const order: CompletedOrder = {
  intentId: "intent-1",
  checkoutToken: "checkout-1",
  orderId: "order-1",
  date: new Date("2026-01-01T00:00:00Z"),
  paymentMethod: "USDC",
  txSignature: "signature-1",
  walletAddress: "wallet-1",
  customer: {},
  items: [
    {
      productId: "product-1",
      title: "Product",
      eventStage: null,
      quantity: 1,
      unitPriceUsdc: 5,
    },
  ],
  totals: { subtotal: 5, vat: 0, fee: 0, total: 5 },
  tickets: [{ id: "ticket-1" }],
};

function setup(completedOrder = order) {
  const setTicketsDownloaded = vi.fn();
  const setTicketPdfFailed = vi.fn();
  const hook = renderHook(() =>
    useCartPdf({ completedOrder, setTicketsDownloaded, setTicketPdfFailed }),
  );
  return { ...hook, setTicketsDownloaded, setTicketPdfFailed };
}

describe("useCartPdf", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.isMobileBrowser.mockReturnValue(true);
    mocks.buildTicketsPdf.mockResolvedValue({
      doc: {},
      filename: "tickets.pdf",
    });
    mocks.buildReceiptPdf.mockResolvedValue({
      doc: {},
      filename: "receipt.pdf",
    });
    mocks.savePdf.mockResolvedValue("saved");
    mocks.isStaleBuildError.mockReturnValue(false);
    mocks.isAdmission.mockReturnValue(false);
  });

  it("prebuilds and saves the ticket PDF on mobile", async () => {
    const { result, setTicketsDownloaded } = setup();
    await waitFor(() =>
      expect(mocks.buildTicketsPdf).toHaveBeenCalledWith(order),
    );
    act(() => result.current.handleDownloadTickets());
    await waitFor(() =>
      expect(setTicketsDownloaded).toHaveBeenCalledWith(true),
    );
    expect(mocks.savePdf).toHaveBeenCalledWith({}, "tickets.pdf");
  });

  it("reports a failed ticket build so checkout can keep the drawer open", async () => {
    const error = new Error("PDF failed");
    mocks.buildTicketsPdf.mockRejectedValue(error);
    const { result, setTicketPdfFailed } = setup();
    await waitFor(() => expect(mocks.buildTicketsPdf).toHaveBeenCalled());
    act(() => result.current.handleDownloadTickets());
    await waitFor(() => expect(setTicketPdfFailed).toHaveBeenCalledWith(true));
    expect(mocks.showToast).toHaveBeenCalledWith(
      "Could not create the PDF. Please try again.",
      "error",
      8000,
    );
  });

  it("does not mark a cancelled download as completed", async () => {
    mocks.savePdf.mockResolvedValue("cancelled");
    const { result, setTicketsDownloaded } = setup();
    await waitFor(() => expect(mocks.buildTicketsPdf).toHaveBeenCalled());
    act(() => result.current.handleDownloadTickets());
    await waitFor(() => expect(mocks.savePdf).toHaveBeenCalled());
    expect(setTicketsDownloaded).not.toHaveBeenCalled();
  });

  it("skips receipt downloads when there are no physical products", () => {
    const { result } = setup({ ...order, tickets: [], items: [] });
    expect(result.current.hasProducts).toBe(false);
    act(() => result.current.handleDownloadReceipt());
    expect(mocks.buildReceiptPdf).not.toHaveBeenCalled();
  });
});
