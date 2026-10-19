import { config } from "../config";
import i18n from "../i18n";
import { paidAmountForOrder } from "./orderTotals";
import { formatUsdc } from "./money";
import { buildPaymentExplorerUrl } from "./paymentExplorer";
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
  const [{ default: jsPDF }, QRCode] = await Promise.all([
    import("jspdf"),
    collectionCode ? import("qrcode") : Promise.resolve(null),
  ]);
  const doc = new jsPDF();
  const left = 20;
  const right = 190;
  let y = 20;

  // Anything that needs vertical room reserves it first, so a long item
  // list can't push the collection QR off the page.
  const PAGE_BOTTOM = doc.internal.pageSize.getHeight() - 20;
  const ensureRoom = (mm: number) => {
    if (y + mm <= PAGE_BOTTOM) return;
    doc.addPage();
    y = 20;
  };

  doc.setFontSize(18);
  doc.text(i18n.t("ui.orderPdf.wrhseReceipt"), left, y);
  y += 10;

  doc.setFontSize(10);
  doc.text(`Order: ${orderId}`, left, y);
  y += 6;
  doc.text(`Date: ${date.toLocaleString()}`, left, y);
  y += 6;
  doc.text(`Paid with: ${method}`, left, y);
  y += 10;

  doc.setFontSize(12);
  doc.text(i18n.t("ui.orderPdf.billedTo"), left, y);
  y += 6;
  doc.setFontSize(10);
  if (typeof buyer.name === "string" && buyer.name) {
    doc.text(buyer.name, left, y);
    y += 5;
  }
  if (typeof buyer.email === "string" && buyer.email) {
    doc.text(buyer.email, left, y);
    y += 5;
  }
  const addressLine = [buyer.address, buyer.city, buyer.province, buyer.country]
    .filter(
      (value): value is string => typeof value === "string" && Boolean(value),
    )
    .join(", ");
  if (addressLine) {
    doc.text(addressLine, left, y);
    y += 5;
  }
  y += 5;

  doc.setFontSize(12);
  doc.text(i18n.t("ui.orderPdf.items"), left, y);
  y += 6;
  doc.setFontSize(10);
  items.forEach((item) => {
    // Wrapped short of the price column, so a long title can't run into it.
    const lines = doc.splitTextToSize(
      `${item.quantity}x ${item.title}${item.size ? ` (Size: ${item.size})` : ""}`,
      right - left - 35,
    );
    ensureRoom(lines.length * 5 + 1);
    doc.text(lines, left, y);
    doc.text(`$${formatUsdc(item.quantity * item.unitPriceUsdc)}`, right, y, {
      align: "right",
    });
    y += lines.length * 5 + 1;
  });

  // Keep the divider and totals on the same page.
  ensureRoom(34);
  y += 2;
  doc.line(left, y, right, y);
  y += 8;

  const row = (label: string, value: string, big = false) => {
    doc.setFontSize(big ? 12 : 10);
    doc.text(label, left, y);
    doc.text(value, right, y, { align: "right" });
    y += big ? 8 : 6;
  };
  row("Subtotal", `$${formatUsdc(totals.subtotal)}`);
  row("VAT (16%)", `$${formatUsdc(totals.vat)}`);
  row("Transaction fee (1.6%)", `$${formatUsdc(totals.fee)}`);
  row("Total", `$${formatUsdc(totals.total)} ${method}`, true);
  row("Total paid", `${formatUsdc(paidAmountForOrder(order))} ${method}`, true);

  if (sig) {
    ensureRoom(16);
    y += 6;
    doc.setFontSize(9);
    doc.text(`Transaction signature: ${sig}`, left, y);
    y += 5;
    const explorerUrl = buildPaymentExplorerUrl(sig, order.paymentChain);
    if (explorerUrl) doc.text(explorerUrl, left, y);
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

    // Keep the heading and QR together; a split QR won't scan.
    ensureRoom(66);
    y += 14;
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text(i18n.t("ui.orderPdf.collectingInPerson"), left, y);
    y += 6;
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    doc.text(i18n.t("ui.orderPdf.showThisToTheSeller"), left, y);
    y += 4;

    const qrSize = 42;
    doc.addImage(qr, "PNG", left, y, qrSize, qrSize);

    // Printed as text too, in case the QR won't scan.
    doc.setFontSize(8);
    doc.text(i18n.t("ui.orderPdf.collectionCode"), left + qrSize + 8, y + 16);
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(9);
    doc.text(
      doc.splitTextToSize(collectionCode, right - left - qrSize - 8),
      left + qrSize + 8,
      y + 22,
    );
  }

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
