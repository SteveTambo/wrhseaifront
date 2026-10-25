import { describe, expect, it, vi } from "vitest";

const drawItemRow = vi.hoisted(() => vi.fn(() => 10));

vi.mock("jspdf", () => ({
  default: class {
    internal = { pageSize: { getHeight: () => 297 } };
    addPage() {}
  },
}));

vi.mock("./orderReceiptLayout", () => ({
  COLLECT_BOX_HEIGHT: 0,
  drawBilledTo: vi.fn(() => 0),
  drawCollection: vi.fn(),
  drawFooter: vi.fn(),
  drawHeader: vi.fn(),
  drawItemRow,
  drawItemsHeader: vi.fn(() => 0),
  drawMeta: vi.fn(() => 0),
  drawProof: vi.fn(() => 0),
  drawStatus: vi.fn(() => 0),
  drawTotals: vi.fn(() => 0),
  loadReceiptLogo: vi.fn(async () => null),
}));

import { buildReceiptPdf } from "./orderPdf";

describe("buildReceiptPdf item sizes", () => {
  it("prints the selected apparel size beside its product", async () => {
    await buildReceiptPdf({
      orderId: "order-1",
      date: new Date("2026-10-02T09:00:00Z"),
      paymentMethod: "USDC",
      customer: {},
      items: [
        {
          title: "WRHSE Hoodie",
          size: "XXL",
          quantity: 1,
          unitPriceUsdc: 24,
        },
      ],
      totals: { subtotal: 24, vat: 0, fee: 0, total: 24 },
      collectionCode: null,
    });

    expect(drawItemRow).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(Number),
      0,
      expect.objectContaining({ title: "WRHSE Hoodie (Size: XXL)" }),
    );
  });
});
