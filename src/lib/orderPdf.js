// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { config } from "../config";
import { cloudinaryUrl } from "./cloudinaryImage";
import { ticketStageLabel } from "./eventStage";
import { paidAmountForOrder } from "./orderTotals";
import { formatUsdc } from "./money";
import { buildSolscanTxUrl } from "./solanaCluster";

// Where a scanned ticket QR should point.
//
// This used to be window.location.origin, which is wrong everywhere the
// ticket actually matters: in dev it bakes http://localhost:5173 into the
// PDF, and inside the Android WebView the origin is https://localhost —
// neither resolves to anything on the phone at the door, and the PDF
// outlives the session that produced it. It has to be the public site,
// which the running page has no way to know, so it is configured.
//
// Falls back to the current origin only so a preview build with no env set
// still produces a QR rather than "undefined/verify/...".
export const PUBLIC_SITE_URL = (
  config.publicSiteUrl || window.location.origin
).replace(/\/+$/, "");

// The store's logo, as something jsPDF's addImage will take.
//
// Goes through a canvas rather than handing the URL straight to jsPDF
// for two reasons: jsPDF needs the raw bytes and won't fetch for us, and
// Cloudinary's f_auto can serve webp/avif, which it can't decode. Drawing
// to a canvas and re-exporting PNG sidesteps both.
//
// Deliberately best-effort and never rethrows: a CORS refusal, a broken
// URL or a store that simply never set a logo all end the same way, with
// the plain unbranded ticket that every ticket looked like before this.
// A missing logo must not cost the buyer their admission PDF.
export async function loadLogoDataUrl(url) {
  if (!url) return null;
  try {
    // Capped small — a ticket header is ~14mm tall, and pulling a 3000px
    // original into a PDF the buyer downloads on mobile data is waste.
    const src = cloudinaryUrl(url, 240);
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      // Required for the canvas below to stay untainted; Cloudinary
      // serves delivery URLs with a permissive CORS header.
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

/**
 * Builds a plain, one-page PDF receipt from the completedOrder snapshot
 * taken the moment payment succeeded (see usePaymentFlow). Pure
 * client-side — no server round trip, no stored copy; if the buyer needs
 * another one, wrhseapi's own Order row (see recordOrder) is the durable
 * record.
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

  // Dynamically imported (not a top-level import) so jsPDF and its
  // html2canvas/DOMPurify dependencies only ever load for a buyer who
  // actually clicks this button, instead of bloating the main bundle
  // Navbar/Cart already ship on every page.
  //
  // qrcode only loads when there's actually a code to draw — an order
  // recorded before collection codes existed, or one whose recordOrder
  // call failed, still gets its receipt.
  const [{ default: jsPDF }, QRCode] = await Promise.all([
    import("jspdf"),
    collectionCode ? import("qrcode") : Promise.resolve(null),
  ]);
  const doc = new jsPDF();
  const left = 20;
  const right = 190;
  let y = 20;

  // This receipt was written assuming one page, which held right up
  // until it started carrying the collection QR: a long enough item
  // list pushed the QR — the one thing on here that the buyer needs to
  // actually receive their order — clean off the bottom of the page,
  // silently. Anything that needs vertical room asks for it first.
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
    ensureRoom(6);
    doc.text(`${item.quantity}x ${item.title}`, left, y);
    doc.text(`$${formatUsdc(item.quantity * item.unitPriceUsdc)}`, right, y, {
      align: "right",
    });
    y += 6;
  });

  // The totals block and the divider above it belong together — a page
  // break between them reads as a receipt with no total.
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
  row("Total", `$${formatUsdc(totals.total)} USDC`, true);
  row("Total paid", `${formatUsdc(paidAmountForOrder(order))} ${method}`, true);

  if (sig) {
    ensureRoom(16);
    y += 6;
    doc.setFontSize(9);
    doc.text(`Transaction signature: ${sig}`, left, y);
    y += 5;
    doc.text(buildSolscanTxUrl(sig), left, y);
  }

  // The collection QR. This is now the only way an order the buyer
  // picks up in person gets marked delivered — the merchant scans it
  // at the stall — which protects the buyer as much as the seller:
  // nothing can be recorded as handed over unless the buyer was
  // standing there with this.
  //
  // Same URL-not-bare-code reasoning as the ticket QR: a phone's stock
  // camera resolves /collect/<code> to something actionable instead of
  // showing 22 characters of base64 and leaving the stall to type them.
  if (collectionCode && QRCode) {
    const qr = await QRCode.toDataURL(
      `${PUBLIC_SITE_URL}/collect/${collectionCode}`,
      {
        margin: 1,
        width: 512,
        errorCorrectionLevel: "M",
      },
    );

    // The whole block, heading through QR, kept on one page — a QR
    // split across a page break scans as nothing.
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

    // Printed beside the QR for the same reason it's printed under the
    // ticket QR: a cracked screen or a scanner that won't focus
    // shouldn't stop someone collecting what they paid for.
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
 * Builds one A6-ish page per admission ticket, each carrying its own QR.
 *
 * One page per ticket rather than one sheet listing all of them: each
 * code is redeemed separately at the door, so a group arriving apart
 * needs to be able to send each other a single page. jsPDF is imported
 * lazily here for the same reason as the receipt — neither library
 * should be in the bundle for buyers who never check out.
 * @param {object} order
 * @returns {Promise<{ doc: import("jspdf").jsPDF, filename: string }>}
 */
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
  } = order;
  // The logo is fetched alongside the libraries rather than after them
  // — it's a network round trip either way, and a buyer standing on a
  // success screen shouldn't wait for them in sequence. Resolves to
  // null on any failure (see loadLogoDataUrl) and the ticket falls back
  // to the plain wordmark header.
  const [{ default: jsPDF }, QRCode, logo] = await Promise.all([
    import("jspdf"),
    import("qrcode"),
    loadLogoDataUrl(store?.logoUrl),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a6" });
  const W = doc.internal.pageSize.getWidth();

  for (let i = 0; i < tickets.length; i += 1) {
    const t = tickets[i];
    if (i > 0) doc.addPage();
    const matchingItem = items.find((item) => item.title === t.productTitle);
    const ticketStage = ticketStageLabel({
      ...t,
      eventStage: t.eventStage || matchingItem?.eventStage,
    });

    // The QR carries a verify URL rather than the bare code, so a
    // phone's stock camera resolves it to something actionable instead
    // of showing 22 characters of base64 and leaving the door to type
    // them. The merchant's scanner reads the code back out of the path.
    const verifyUrl = `${PUBLIC_SITE_URL}/verify/${t.code}?date=${encodeURIComponent(t.eventDate || matchingItem?.eventDate || "")}`;
    const qr = await QRCode.toDataURL(verifyUrl, {
      margin: 1,
      width: 512,
      errorCorrectionLevel: "M",
    });

    doc.setFillColor(0, 0, 0);
    doc.rect(0, 0, W, 18, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text("WRHSE", 10, 12);
    doc.setFontSize(8);
    doc.text("ADMIT ONE", W - 10, 12, { align: "right" });

    doc.setTextColor(0, 0, 0);

    // The seller's own mark, under the WRHSE band. A ticket is the one
    // thing from this whole flow the buyer keeps and shows to someone
    // else, so it's worth it carrying whose event it actually is —
    // WRHSE is the platform, not the promoter.
    //
    // Height-constrained, width derived from the real aspect ratio: a
    // wordmark logo and a square one are both common, and forcing
    // either into a fixed box would squash it.
    let headerBottom = 24;
    if (logo) {
      const logoH = 10;
      const logoW = Math.min(logoH * logo.ratio, W - 20);
      doc.addImage(logo.dataUrl, "PNG", 10, headerBottom, logoW, logoH);
      // The name sits beside the logo when there's room for it, since
      // a logo alone often isn't legible at 10mm.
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
      // No branding at all — keep the original spacing exactly, so a
      // store without a logo gets the ticket it always got.
      headerBottom = 22;
    }

    const rawTitleLines = doc.splitTextToSize(t.productTitle, W - 20);
    const titleLines = rawTitleLines.slice(0, 3);
    if (rawTitleLines.length > titleLines.length) {
      titleLines[titleLines.length - 1] += "...";
    }
    doc.setFontSize(titleLines.length > 2 ? 10 : 13);
    const titleY = headerBottom + 6;
    doc.text(titleLines, 10, titleY);

    const ticketTypeY = titleY + titleLines.length * 6 + 1;
    if (ticketStage !== "Unknown") {
      doc.setFontSize(10);
      doc.setTextColor(26, 156, 77);
      doc.text(`Ticket stage: ${ticketStage}`, 10, ticketTypeY);
      doc.setTextColor(0, 0, 0);
    }

    doc.setFontSize(8);
    doc.setTextColor(110, 110, 110);
    const ticketInfoY =
      ticketStage !== "Unknown" ? ticketTypeY + 8 : headerBottom + 18;
    doc.text(`Ticket ${i + 1} of ${tickets.length}`, 10, ticketInfoY);
    if (buyer?.name) doc.text(buyer.name, 10, ticketInfoY + 5);
    if (t.eventDate || matchingItem?.eventDate) {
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
      `Paid: ${formatUsdc(paidAmountForOrder({ paymentMethod, totals }))} ${paymentMethod}`,
      10,
      ticketInfoY + (t.eventDate || matchingItem?.eventDate ? 20 : 15),
    );

    // Everything below flows from headerBottom rather than fixed page
    // coordinates — a store with a logo pushes the whole ticket down,
    // and a hardcoded QR position would have landed on top of the
    // buyer's own name. The offsets are the original ones measured
    // from the old fixed header, so an unbranded ticket comes out
    // pixel-identical to before.
    const qrTop =
      ticketInfoY + (t.eventDate || matchingItem?.eventDate ? 26 : 21);
    const pageBottom = doc.internal.pageSize.getHeight() - 8;
    const qrSize = Math.max(28, Math.min(46, pageBottom - qrTop - 18));
    doc.addImage(qr, "PNG", (W - qrSize) / 2, qrTop, qrSize, qrSize);

    doc.setFontSize(7);
    doc.setTextColor(140, 140, 140);
    // The code is printed under the QR as a fallback: a cracked screen,
    // a bad print or a scanner that won't focus shouldn't stop someone
    // getting in, and the door can key it in by hand.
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
