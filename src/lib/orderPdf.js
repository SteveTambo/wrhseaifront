// @ts-nocheck
import { screeningLabel } from "./cinema";

import { config } from "../config";
import { cloudinaryUrl } from "./cloudinaryImage";
import { ticketStageLabel } from "./eventStage";
import { paidAmountForOrder } from "./orderTotals";
import { formatUsdc } from "./money";
import { buildPaymentExplorerUrl } from "./paymentExplorer";

// Public site for ticket QR links. window.location.origin would be
// localhost in dev and https://localhost in the Android app, neither of
// which works on a phone at the door. Falls back to the origin only so a
// build without the env var still produces a usable QR.
export const PUBLIC_SITE_URL = (
  config.publicSiteUrl || window.location.origin
).replace(/\/+$/, "");

// Store logo as a PNG data URL for jsPDF. Drawn through a canvas because
// jsPDF needs raw bytes and can't decode Cloudinary's webp/avif.
// Best-effort: any failure returns null and the ticket prints unbranded.
export async function loadLogoDataUrl(url) {
  if (!url) return null;
  try {
    // A ticket header is ~14mm tall; no need for the full-size original.
    const src = cloudinaryUrl(url, 240);
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      // Keeps the canvas untainted; Cloudinary sends a permissive CORS header.
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("logo failed to load"));
      el.src = src;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d").drawImage(img, 0, 0);
    return {
      dataUrl: canvas.toDataURL("image/png"),
      ratio: img.naturalWidth / img.naturalHeight,
    };
  } catch {
    return null;
  }
}

// Each deploy removes the previous build's files, so a page opened before a
// deploy can no longer load the PDF libraries. Loading them when checkout
// opens finds that out before the buyer pays.
export function preloadPdfTools() {
  return Promise.all([import("jspdf"), import("qrcode")]);
}

export function isStaleBuildError(err) {
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported/i.test(
    String(err?.message || err),
  );
}

/**
 * One-page PDF receipt built client-side from the completedOrder snapshot.
 * The API's Order row is the durable record.
 * @param {object} order
 * @returns {Promise<{ doc: import("jspdf").jsPDF, filename: string }>}
 */
export async function buildReceiptPdf(order) {
  const {
    orderId,
    date,
    paymentMethod: method,
    txSignature: sig,
    customer: buyer,
    items,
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
  const ensureRoom = (mm) => {
    if (y + mm <= PAGE_BOTTOM) return;
    doc.addPage();
    y = 20;
  };

  doc.setFontSize(18);
  doc.text("WRHSE Receipt", left, y);
  y += 10;

  doc.setFontSize(10);
  doc.text(`Order: ${orderId}`, left, y);
  y += 6;
  doc.text(`Date: ${date.toLocaleString()}`, left, y);
  y += 6;
  doc.text(`Paid with: ${method}`, left, y);
  y += 10;

  doc.setFontSize(12);
  doc.text("Billed to", left, y);
  y += 6;
  doc.setFontSize(10);
  if (buyer.name) {
    doc.text(buyer.name, left, y);
    y += 5;
  }
  if (buyer.email) {
    doc.text(buyer.email, left, y);
    y += 5;
  }
  const addressLine = [buyer.address, buyer.city, buyer.province, buyer.country]
    .filter(Boolean)
    .join(", ");
  if (addressLine) {
    doc.text(addressLine, left, y);
    y += 5;
  }
  y += 5;

  doc.setFontSize(12);
  doc.text("Items", left, y);
  y += 6;
  doc.setFontSize(10);
  items.forEach((item) => {
    // Wrapped short of the price column, so a long title can't run into it.
    const lines = doc.splitTextToSize(
      `${item.quantity}x ${item.title}`,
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

  const row = (label, value, big) => {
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
    doc.text("Collecting in person", left, y);
    y += 6;
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    doc.text("Show this to the seller when you pick your order up.", left, y);
    y += 4;

    const qrSize = 42;
    doc.addImage(qr, "PNG", left, y, qrSize, qrSize);

    // Printed as text too, in case the QR won't scan.
    doc.setFontSize(8);
    doc.text("Collection code", left + qrSize + 8, y + 16);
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
export const CINEMA_PDF_COLORS = {
  black: [11, 7, 19],
  accent: [108, 60, 233],
  light: [166, 123, 255],
  deep: [58, 23, 128],
  tint: [241, 235, 255],
};
export const EVENT_PDF_COLORS = {
  black: [17, 17, 17],
  accent: [217, 45, 45],
  light: [255, 122, 122],
  deep: [139, 16, 16],
  tint: [255, 238, 238],
};

export async function buildTicketsPdf(order) {
  const {
    orderId,
    date,
    customer: buyer,
    items = [],
    tickets,
    store,
    paymentMethod,
    totals,
    paidAmount,
  } = order;
  // Fetch the logo in parallel with the libraries. null on failure, which
  // gives the plain wordmark header.
  const [{ default: jsPDF }, QRCode, logo] = await Promise.all([
    import("jspdf"),
    import("qrcode"),
    loadLogoDataUrl(store?.logoUrl),
  ]);

  const doc = new jsPDF({
    unit: "mm",
    format: tickets.some((t) => t.admissionKind === "CINEMA") ? "a5" : "a6",
  });
  const W = doc.internal.pageSize.getWidth();

  for (let i = 0; i < tickets.length; i += 1) {
    const t = tickets[i];
    if (i > 0) doc.addPage();
    const matchingItem = items.find((item) => item.title === t.productTitle);
    const cinema = t.cinema || matchingItem?.cinema;
    const ticketStage = cinema
      ? "Unknown"
      : ticketStageLabel({
          ...t,
          eventStage: t.eventStage || matchingItem?.eventStage,
        });

    // A verify URL rather than the bare code, so a phone camera can open it.
    // The merchant's scanner reads the code from the path.
    const verifyUrl = `${PUBLIC_SITE_URL}/verify/${t.code}?date=${encodeURIComponent(t.eventDate || matchingItem?.eventDate || "")}`;
    const qr = await QRCode.toDataURL(verifyUrl, {
      margin: 1,
      width: 512,
      errorCorrectionLevel: "M",
    });

    const C = cinema ? CINEMA_PDF_COLORS : EVENT_PDF_COLORS;
    doc.setFillColor(...C.black);
    doc.rect(0, 0, W, 18, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text("WRHSE", 10, 12);
    doc.setFontSize(8);
    // A coloured rule under the black band, and the band's own wording.
    doc.setFillColor(...C.accent);
    doc.rect(0, 18, W, 2.2, "F");
    doc.setTextColor(...C.light);
    doc.text(`${cinema ? "CINEMA" : "EVENT"}  ·  ADMIT ONE`, W - 10, 12, {
      align: "right",
    });

    doc.setTextColor(0, 0, 0);

    // Organiser's logo under the WRHSE band. Height is fixed and width follows
    // the aspect ratio so wide and square logos both fit.
    let headerBottom = 24;
    if (logo) {
      const logoH = 10;
      const logoW = Math.min(logoH * logo.ratio, W - 20);
      doc.addImage(logo.dataUrl, "PNG", 10, headerBottom, logoW, logoH);
      // Show the name next to the logo when there's room; small logos are
      // often illegible.
      if (store?.name && W - 20 - logoW > 24) {
        doc.setFontSize(8);
        doc.setTextColor(110, 110, 110);
        doc.text(store.name, 10 + logoW + 4, headerBottom + 6.5);
        doc.setTextColor(0, 0, 0);
      }
      headerBottom += logoH + 4;
    } else if (store?.name) {
      doc.setFontSize(9);
      doc.setTextColor(110, 110, 110);
      doc.text(doc.splitTextToSize(store.name, W - 20), 10, headerBottom + 3);
      doc.setTextColor(0, 0, 0);
      headerBottom += 7;
    } else {
      // No logo: keep the original spacing.
      headerBottom = 22;
    }

    const rawTitleLines = doc.splitTextToSize(t.productTitle, W - 20);
    const titleLines = rawTitleLines.slice(0, 3);
    if (rawTitleLines.length > titleLines.length) {
      titleLines[titleLines.length - 1] += "...";
    }
    doc.setFontSize(titleLines.length > 2 ? 10 : 13);
    const titleY = headerBottom + 6;
    doc.setTextColor(...C.deep);
    doc.text(titleLines, 10, titleY);

    const ticketTypeY = titleY + titleLines.length * 6 + 1;
    if (ticketStage !== "Unknown") {
      // The stage sits on a tinted plate, like the cinema screening details.
      doc.setFillColor(...C.tint);
      doc.roundedRect(8, ticketTypeY - 5.5, W - 16, 8, 2, 2, "F");
      doc.setFontSize(10);
      doc.setTextColor(...C.deep);
      doc.text(`Ticket stage: ${ticketStage}`, 10, ticketTypeY);
      doc.setTextColor(0, 0, 0);
    }

    doc.setFontSize(8);
    doc.setTextColor(110, 110, 110);
    const ticketInfoY =
      ticketStage !== "Unknown" ? ticketTypeY + 8 : headerBottom + 18;
    doc.text(`Ticket ${i + 1} of ${tickets.length}`, 10, ticketInfoY);
    if (buyer?.name) doc.text(buyer.name, 10, ticketInfoY + 5);
    if (!cinema && (t.eventDate || matchingItem?.eventDate)) {
      doc.text(
        `Event ends: ${new Date(t.eventDate || matchingItem.eventDate).toLocaleDateString()}`,
        10,
        ticketInfoY + 10,
      );
    }
    doc.text(
      new Date(date).toLocaleString(),
      10,
      ticketInfoY + (t.eventDate || matchingItem?.eventDate ? 15 : 10),
    );
    doc.text(
      // The whole order's payment, not this ticket's price.
      `Order total paid: ${formatUsdc(paidAmountForOrder({ paymentMethod, totals, paidAmount }))} ${paymentMethod}`,
      10,
      ticketInfoY + (t.eventDate || matchingItem?.eventDate ? 20 : 15),
    );

    let cinemaBottom = 0;
    if (cinema) {
      const lines = doc.splitTextToSize(
        [
          cinema.movieTitle,
          screeningLabel(cinema) + " · " + cinema.timezone,
          cinema.auditorium,
          cinema.venueAddress,
          ...(t.seat ? [`Seat ${t.seat}`] : []),
        ].join("\n"),
        W - 20,
      );
      const start = ticketInfoY + 25;
      // The screening details sit on a light purple plate, in deep purple.
      doc.setFillColor(...C.tint);
      doc.roundedRect(8, start - 4, W - 16, lines.length * 4 + 6, 2, 2, "F");
      doc.setTextColor(...C.deep);
      doc.text(lines, 10, start);
      cinemaBottom = start + lines.length * 4 + 8;
    }
    // Lay out from headerBottom so a logo pushes everything down instead of
    // overlapping. Unbranded tickets keep the original positions.
    const qrTop = Math.max(
      cinemaBottom,
      ticketInfoY + (t.eventDate || matchingItem?.eventDate ? 26 : 21),
    );
    const pageBottom = doc.internal.pageSize.getHeight() - 8;
    const qrSize = Math.max(28, Math.min(46, pageBottom - qrTop - 18));
    doc.addImage(qr, "PNG", (W - qrSize) / 2, qrTop, qrSize, qrSize);
    // A coloured frame around the code, and a black band closing the ticket.
    doc.setDrawColor(...C.accent);
    doc.setLineWidth(0.8);
    doc.roundedRect(
      (W - qrSize) / 2 - 2,
      qrTop - 2,
      qrSize + 4,
      qrSize + 4,
      2,
      2,
      "S",
    );
    doc.setFillColor(...C.black);
    doc.rect(0, doc.internal.pageSize.getHeight() - 8, W, 8, "F");

    doc.setFontSize(7);
    doc.setTextColor(...C.deep);
    // Printed under the QR so the door can type it if scanning fails.
    doc.text(t.code, W / 2, qrTop + qrSize + 6, { align: "center" });
    doc.text(`Order ${orderId}`, W / 2, qrTop + qrSize + 11, {
      align: "center",
    });
    doc.setFontSize(6.5);
    doc.text(
      "Valid for one admission. Scannable at the door.",
      W / 2,
      qrTop + qrSize + 18,
      {
        align: "center",
      },
    );
  }

  return { doc, filename: `wrhse-tickets-${orderId}.pdf` };
}
