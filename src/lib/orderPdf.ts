import { config } from "../config";
import { paidAmountForOrder } from "./orderTotals";
import { formatUsdc } from "./money";
import { buildPaymentExplorerUrl } from "./paymentExplorer";
import {
  COLLECT_BOX_HEIGHT,
  drawBilledTo,
  drawCollection,
  drawFooter,
  drawHeader,
  drawItemRow,
  drawItemsHeader,
  drawMeta,
  drawProof,
  drawStatus,
  drawTotals,
  loadReceiptLogo,
} from "./orderReceiptLayout";
import type { jsPDF } from "jspdf";

interface ReceiptBuyer extends Record<string, unknown> {
  name?: unknown;
  email?: unknown;
  address?: unknown;
  city?: unknown;
  province?: unknown;
  country?: unknown;
}

interface PdfOrder {
  orderId: string | number;
  date: Date;
  paymentMethod: string;
  txSignature?: string;
  paymentChain?: string;
  customer: ReceiptBuyer;
  items?: Array<{
    title: string;
    size?: string;
    quantity: number;
    unitPriceUsdc: number;
  }>;
  totals: { subtotal: number; vat: number; fee: number; total: number };
  paidAmount?: number;
  collectionCode?: string | null;
}

// Public site for ticket QR links. window.location.origin would be
// localhost in dev and https://localhost in the Android app, neither of
// which works on a phone at the door. Falls back to the origin only so a
// build without the env var still produces a usable QR.
export const PUBLIC_SITE_URL = (
  config.publicSiteUrl || window.location.origin
).replace(/\/+$/, "");

// Each deploy removes the previous build's files, so a page opened before a
// deploy can no longer load the PDF libraries. Loading them when checkout
// opens finds that out before the buyer pays.
export function preloadPdfTools() {
  return Promise.all([import("jspdf"), import("qrcode")]);
}

export function isStaleBuildError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported/i.test(
    message,
  );
}

/**
 * One-page PDF receipt built client-side from the completedOrder snapshot.
 * The API's Order row is the durable record.
 */
export async function buildReceiptPdf(
  order: PdfOrder,
): Promise<{ doc: jsPDF; filename: string }> {
  const {
    orderId,
    date,
    paymentMethod: method,
    txSignature: sig,
    customer: buyer,
    items = [],
    totals,
    collectionCode,
  } = order;

  // Loaded on demand to keep jsPDF out of the main bundle. qrcode is skipped
  // when there is no collection code.
  const [{ default: jsPDF }, QRCode, logo] = await Promise.all([
    import("jspdf"),
    collectionCode ? import("qrcode") : Promise.resolve(null),
    loadReceiptLogo(),
  ]);
  const doc = new jsPDF();
  let y = 46;

  // Anything that needs vertical room reserves it first, so a long item
  // list can't push the collection QR off the page. Each page ends in the
  // footer band, which the reserved margin keeps clear of.
  const PAGE_BOTTOM = doc.internal.pageSize.getHeight() - 20;
  const ensureRoom = (mm: number) => {
    if (y + mm <= PAGE_BOTTOM) return false;
    drawFooter(doc);
    doc.addPage();
    y = 20;
    return true;
  };

  drawHeader(doc, logo);
  y += drawStatus(doc, y);
  y += drawMeta(doc, y, {
    orderId: String(orderId),
    date: date.toLocaleString(),
    method,
  });

  const addressLine = [buyer.address, buyer.city, buyer.province, buyer.country]
    .filter(
      (value): value is string => typeof value === "string" && Boolean(value),
    )
    .join(", ");
  const billedTo = [buyer.name, buyer.email, addressLine].filter(
    (value): value is string => typeof value === "string" && Boolean(value),
  );
  if (billedTo.length) y += drawBilledTo(doc, y, billedTo);

  ensureRoom(24);
  y += drawItemsHeader(doc, y);
  items.forEach((item, index) => {
    // A row is at most two lines; the header repeats after a page break.
    if (ensureRoom(14)) y += drawItemsHeader(doc, y);
    y += drawItemRow(doc, y, index, {
      title: `${item.title}${item.size ? ` (Size: ${item.size})` : ""}`,
      quantity: item.quantity,
      amount: `$${formatUsdc(item.quantity * item.unitPriceUsdc)}`,
    });
  });

  // Keep the totals together on one page.
  ensureRoom(42);
  y += 4;
  y += drawTotals(
    doc,
    y,
    totals,
    `${formatUsdc(paidAmountForOrder(order))} ${method}`,
  );

  if (sig) {
    ensureRoom(26);
    y += drawProof(doc, y, {
      signature: sig,
      explorerUrl: buildPaymentExplorerUrl(sig, order.paymentChain) || null,
    });
  }

  // Collection QR. The merchant scans it at the stall to mark the order
  // delivered. It encodes a /collect URL so a phone camera can open it.
  if (collectionCode && QRCode) {
    const qr = await QRCode.toDataURL(
      `${PUBLIC_SITE_URL}/collect/${collectionCode}`,
      {
        margin: 1,
        width: 512,
        errorCorrectionLevel: "M",
      },
    );

    // Keep the box and QR together; a split QR won't scan.
    ensureRoom(COLLECT_BOX_HEIGHT + 8);
    drawCollection(doc, y, qr, collectionCode);
  }
  drawFooter(doc);

  return { doc, filename: `wrhse-receipt-${orderId}.pdf` };
}

/**
 * One page per admission ticket, each with its own QR, so a group can
 * share tickets individually.
 * @param {object} order
 * @returns {Promise<{ doc: import("jspdf").jsPDF, filename: string }>}
 */
// Admission tickets share one layout (a black band with a coloured rule, a
// coloured title, a plate for the details, a framed code and a black footer
// band) and differ by colour, so the door can tell them apart at a glance:
// cinema is purple and black, events are red and black. RGB for jsPDF.

export {
  buildTicketsPdf,
  CINEMA_PDF_COLORS,
  EVENT_PDF_COLORS,
} from "./orderTicketsPdf";
export { loadLogoDataUrl } from "./orderPdfShared";
