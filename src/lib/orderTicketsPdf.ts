import { screeningLabel } from "./cinema";
import { formatEventDate } from "./formatEventDate";
import i18n from "../i18n";
import type { CinemaDetails } from "./cinema";
import { ticketStageLabel } from "./eventStage";
import { paidAmountForOrder } from "./orderTotals";
import { formatUsdc } from "./money";
import { PUBLIC_SITE_URL, loadLogoDataUrl } from "./orderPdfShared";
import { fitLine } from "./orderReceiptLayout";
import type { jsPDF } from "jspdf";

interface PdfItem {
  title: string;
  quantity: number;
  unitPriceUsdc: number;
  eventStage?: string | null;
  eventDate?: string | null;
  cinema?: unknown;
}
interface PdfOrder {
  orderId: string | number;
  date: Date;
  paymentMethod: string;
  txSignature?: string;
  paymentChain?: string;
  customer: Record<string, unknown>;
  items?: PdfItem[];
  totals: { subtotal: number; vat: number; fee: number; total: number };
  paidAmount?: number;
  tickets?: unknown[];
  store?: unknown;
}
interface PdfTicket {
  code: string;
  productTitle: string;
  eventStage?: string | null;
  eventDate?: string | null;
  admissionKind?: string | null;
  cinema?: unknown;
  seat?: string | null;
}
function isPdfTicket(value: unknown): value is PdfTicket {
  if (typeof value !== "object" || value === null) return false;
  const ticket = value as Partial<PdfTicket>;
  return (
    typeof ticket.code === "string" && typeof ticket.productTitle === "string"
  );
}
type PdfColor = [number, number, number];
type PdfColorSet = Record<
  "black" | "accent" | "light" | "deep" | "tint",
  PdfColor
>;

export const CINEMA_PDF_COLORS: PdfColorSet = {
  black: [11, 7, 19],
  accent: [108, 60, 233],
  light: [166, 123, 255],
  deep: [58, 23, 128],
  tint: [241, 235, 255],
};
export const EVENT_PDF_COLORS: PdfColorSet = {
  black: [17, 17, 17],
  accent: [217, 45, 45],
  light: [255, 122, 122],
  deep: [139, 16, 16],
  tint: [255, 238, 238],
};

function drawTicketHeader(
  doc: jsPDF,
  options: {
    width: number;
    cinema: boolean;
    logo: { dataUrl: string; ratio: number } | null;
    storeName?: string | null;
    productTitle: string;
    ticketStage: string;
  },
) {
  const { width, cinema, logo, storeName, productTitle, ticketStage } = options;
  const colors = cinema ? CINEMA_PDF_COLORS : EVENT_PDF_COLORS;
  doc.setFillColor(...colors.black);
  doc.rect(0, 0, width, 18, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text("WRHSE", 10, 12);
  doc.setFontSize(8);
  doc.setFillColor(...colors.accent);
  doc.rect(0, 18, width, 2.2, "F");
  doc.setTextColor(...colors.light);
  doc.text(`${cinema ? "CINEMA" : "EVENT"}  ·  ADMIT ONE`, width - 10, 12, {
    align: "right",
  });
  doc.setTextColor(0, 0, 0);

  let headerBottom = 24;
  if (logo) {
    const logoHeight = 10;
    const logoWidth = Math.min(logoHeight * logo.ratio, width - 20);
    doc.addImage(logo.dataUrl, "PNG", 10, headerBottom, logoWidth, logoHeight);
    if (storeName && width - 20 - logoWidth > 24) {
      doc.setFontSize(8);
      doc.setTextColor(110, 110, 110);
      doc.text(
        fitLine(doc, storeName, width - 10 - (10 + logoWidth + 4)),
        10 + logoWidth + 4,
        headerBottom + 6.5,
      );
      doc.setTextColor(0, 0, 0);
    }
    headerBottom += logoHeight + 4;
  } else if (storeName) {
    doc.setFontSize(9);
    doc.setTextColor(110, 110, 110);
    // One line: the title is laid out 7 mm below.
    doc.text(fitLine(doc, storeName, width - 20), 10, headerBottom + 3);
    doc.setTextColor(0, 0, 0);
    headerBottom += 7;
  } else {
    headerBottom = 22;
  }

  // Measured at the size it is drawn at: split at a smaller size, the lines
  // ran off the right edge once drawn at 13 pt. Up to two lines at 13 pt,
  // otherwise up to three at 10 pt, the last trimmed to fit.
  doc.setFontSize(13);
  let rawTitleLines: string[] = doc.splitTextToSize(productTitle, width - 20);
  if (rawTitleLines.length > 2) {
    doc.setFontSize(10);
    rawTitleLines = doc.splitTextToSize(productTitle, width - 20);
  }
  const titleLines = rawTitleLines.slice(0, 3);
  if (rawTitleLines.length > titleLines.length) {
    const last = titleLines.length - 1;
    titleLines[last] = fitLine(doc, `${titleLines[last]}…`, width - 20);
  }
  const titleY = headerBottom + 6;
  doc.setTextColor(...colors.deep);
  doc.text(titleLines, 10, titleY);

  const ticketTypeY = titleY + titleLines.length * 6 + 1;
  if (ticketStage !== "Unknown") {
    doc.setFillColor(...colors.tint);
    doc.roundedRect(8, ticketTypeY - 5.5, width - 16, 8, 2, 2, "F");
    doc.setFontSize(10);
    doc.setTextColor(...colors.deep);
    doc.text(
      fitLine(doc, `Ticket stage: ${ticketStage}`, width - 20),
      10,
      ticketTypeY,
    );
    doc.setTextColor(0, 0, 0);
  }
  doc.setFontSize(8);
  doc.setTextColor(110, 110, 110);
  return {
    colors,
    headerBottom,
    ticketInfoY:
      ticketStage !== "Unknown" ? ticketTypeY + 8 : headerBottom + 18,
  };
}

export async function buildTicketsPdf(
  order: PdfOrder,
): Promise<{ doc: jsPDF; filename: string }> {
  const {
    orderId,
    date,
    customer: buyer,
    items = [],
    tickets: unvalidatedTickets = [],
    store,
    paymentMethod,
    totals,
    paidAmount,
  } = order;
  const tickets = unvalidatedTickets.filter(isPdfTicket);
  const storeDetails =
    typeof store === "object" && store !== null
      ? (store as { logoUrl?: string | null; name?: string | null })
      : null;
  // Fetch the logo in parallel with the libraries. null on failure, which
  // gives the plain wordmark header.
  const [{ default: jsPDF }, QRCode, logo] = await Promise.all([
    import("jspdf"),
    import("qrcode"),
    loadLogoDataUrl(storeDetails?.logoUrl),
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
    const cinemaValue = t.cinema || matchingItem?.cinema;
    const cinema =
      typeof cinemaValue === "object" && cinemaValue !== null
        ? (cinemaValue as CinemaDetails)
        : null;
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

    const { colors: C, ticketInfoY } = drawTicketHeader(doc, {
      width: W,
      cinema: Boolean(cinema),
      logo,
      storeName: storeDetails?.name,
      productTitle: t.productTitle,
      ticketStage,
    });
    doc.text(`Ticket ${i + 1} of ${tickets.length}`, 10, ticketInfoY);
    if (typeof buyer?.name === "string" && buyer.name)
      doc.text(fitLine(doc, buyer.name, W - 20), 10, ticketInfoY + 5);
    const eventDate = t.eventDate || matchingItem?.eventDate;
    if (!cinema && eventDate) {
      doc.text(
        `Event ends: ${formatEventDate(eventDate)}`,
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
      i18n.t("ui.orderTicketsPdf.validForOneAdmissionScannable"),
      W / 2,
      qrTop + qrSize + 18,
      {
        align: "center",
      },
    );
  }

  return { doc, filename: `wrhse-tickets-${orderId}.pdf` };
}
