import i18n from "../i18n";
import { formatUsdc } from "./money";
import type { jsPDF } from "jspdf";

// The receipt's drawing, kept apart from the data it prints (orderPdf.ts).
// Black band, white wordmark, grey plates and black accents: the same family
// as the admission tickets. All lengths are millimetres on an A4 page; RGB
// for jsPDF.

type Rgb = [number, number, number];
const BLACK: Rgb = [17, 17, 17];
// The icon is pure black, so the band behind it matches or its square shows.
const ICON_BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];
const PLATE: Rgb = [245, 245, 245];
const ZEBRA: Rgb = [250, 250, 250];
const RULE: Rgb = [227, 227, 227];
const MUTED: Rgb = [119, 119, 119];
const BODY: Rgb = [68, 68, 68];
const PAID_FILL: Rgb = [232, 243, 233];
const PAID_INK: Rgb = [31, 90, 36];
const PAID_EDGE: Rgb = [46, 125, 50];

export const LEFT = 20;
export const RIGHT = 190;
const PAGE_WIDTH = 210;
const HEADER_HEIGHT = 34;
const FOOTER_HEIGHT = 12;

export interface ReceiptLogo {
  dataUrl: string;
}

const fill = (doc: jsPDF, color: Rgb) => doc.setFillColor(...color);

/**
 * One line that fits `width` mm at the current font size, trimmed with an
 * ellipsis. For fixed one-line slots; anything that may grow wraps with
 * splitTextToSize instead. jsPDF never clips text, so an unmeasured string
 * runs off the page.
 */
export function fitLine(doc: jsPDF, text: string, width: number): string {
  if (doc.getTextWidth(text) <= width) return text;
  let end = text.length;
  while (end > 0 && doc.getTextWidth(`${text.slice(0, end)}…`) > width) end--;
  return `${text.slice(0, end)}…`;
}
const ink = (doc: jsPDF, color: Rgb) => doc.setTextColor(...color);

/** The wrhse app icon as a PNG data URL, or null (the wordmark is typed instead). */
export async function loadReceiptLogo(): Promise<ReceiptLogo | null> {
  try {
    const response = await fetch("/icons/icon-192.png");
    if (!response.ok) return null;
    const blob = await response.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    return dataUrl.startsWith("data:image/") ? { dataUrl } : null;
  } catch {
    return null;
  }
}

/** Black band with the wordmark on the left and the title on the right. */
export function drawHeader(doc: jsPDF, logo: ReceiptLogo | null) {
  fill(doc, ICON_BLACK);
  doc.rect(0, 0, PAGE_WIDTH, HEADER_HEIGHT, "F");
  if (logo) {
    doc.addImage(logo.dataUrl, "PNG", LEFT - 6, 5, 24, 24);
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    ink(doc, WHITE);
    doc.text("wrhse", LEFT, 21);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  ink(doc, WHITE);
  doc.text(i18n.t("ui.orderPdf.wrhseReceipt").toUpperCase(), RIGHT, 17, {
    align: "right",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  ink(doc, [189, 189, 189]);
  doc.text("wrhse.top", RIGHT, 24, { align: "right" });
}

/** Black band along the foot of a page. */
export function drawFooter(doc: jsPDF) {
  const top = doc.internal.pageSize.getHeight() - FOOTER_HEIGHT;
  fill(doc, BLACK);
  doc.rect(0, top, PAGE_WIDTH, FOOTER_HEIGHT, "F");
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  ink(doc, WHITE);
  doc.text("wrhse · wrhse.top", LEFT, top + 7.5);
  doc.setFont("helvetica", "normal");
  ink(doc, [189, 189, 189]);
  doc.text(
    "Questions? Contact the seller or WRHSE support.",
    RIGHT,
    top + 7.5,
    {
      align: "right",
    },
  );
}

/** PAID pill and a thank-you line. Returns the height used. */
export function drawStatus(doc: jsPDF, y: number) {
  doc.setDrawColor(...PAID_EDGE);
  doc.setLineWidth(0.3);
  fill(doc, PAID_FILL);
  doc.roundedRect(LEFT, y - 5, 22, 7, 3.5, 3.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  ink(doc, PAID_INK);
  doc.text("PAID", LEFT + 11, y - 0.4, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  ink(doc, MUTED);
  doc.text("Thank you for your order", RIGHT, y - 0.4, { align: "right" });
  return 10;
}

function labelled(
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  y: number,
  width: number,
) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  ink(doc, MUTED);
  doc.text(label.toUpperCase(), x, y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  ink(doc, BLACK);
  const lines: string[] = doc.splitTextToSize(value, width);
  doc.text(lines, x, y + 5);
  return lines.length;
}

/** Order, date and payment method on a grey plate. Returns the height used. */
export function drawMeta(
  doc: jsPDF,
  y: number,
  meta: { orderId: string; date: string; method: string },
) {
  const lineCount = Math.max(1, Math.ceil(String(meta.orderId).length / 46));
  const height = 10 + lineCount * 4;
  fill(doc, PLATE);
  doc.rect(LEFT, y, RIGHT - LEFT, height, "F");
  labelled(doc, "Order", String(meta.orderId), LEFT + 4, y + 5, 86);
  labelled(doc, "Date", meta.date, LEFT + 98, y + 5, 46);
  labelled(doc, "Paid with", meta.method, LEFT + 150, y + 5, 20);
  return height + 8;
}

/** Billed-to block with a black rule on its left. Returns the height used. */
export function drawBilledTo(doc: jsPDF, y: number, lines: string[]) {
  // A long name, email or address wraps inside the page instead of running
  // off its right edge.
  doc.setFontSize(10);
  const wrapped = lines.map((line, index) => {
    doc.setFont("helvetica", index === 0 ? "bold" : "normal");
    return doc.splitTextToSize(line, RIGHT - LEFT - 5) as string[];
  });
  const lineCount = wrapped.reduce((sum, block) => sum + block.length, 0);
  const height = 8 + lineCount * 5;
  fill(doc, BLACK);
  doc.rect(LEFT, y, 1, height, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  ink(doc, MUTED);
  doc.text(i18n.t("ui.orderPdf.billedTo").toUpperCase(), LEFT + 5, y + 3.5);
  doc.setFontSize(10);
  let row = 0;
  wrapped.forEach((block, index) => {
    doc.setFont("helvetica", index === 0 ? "bold" : "normal");
    ink(doc, index === 0 ? BLACK : BODY);
    doc.text(block, LEFT + 5, y + 9 + row * 5);
    row += block.length;
  });
  return height + 8;
}

const QTY_X = RIGHT - 34;

/** Black header row of the items table. Returns the height used. */
export function drawItemsHeader(doc: jsPDF, y: number) {
  fill(doc, BLACK);
  doc.rect(LEFT, y, RIGHT - LEFT, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  ink(doc, WHITE);
  doc.text(i18n.t("ui.orderPdf.items").toUpperCase(), LEFT + 3, y + 4.8);
  doc.text("QTY", QTY_X, y + 4.8, { align: "center" });
  doc.text("AMOUNT", RIGHT - 3, y + 4.8, { align: "right" });
  return 7;
}

/** One table row, striped by index. Returns the height used. */
export function drawItemRow(
  doc: jsPDF,
  y: number,
  index: number,
  item: { title: string; quantity: number; amount: string },
) {
  // Measured at the size it is drawn at. Split at the header's smaller
  // size, a wrapped title ran into the QTY column and covered the quantity.
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const lines: string[] = doc.splitTextToSize(item.title, QTY_X - LEFT - 12);
  const height = lines.length * 5 + 4;
  if (index % 2 === 1) {
    fill(doc, ZEBRA);
    doc.rect(LEFT, y, RIGHT - LEFT, height, "F");
  }
  doc.setDrawColor(...RULE);
  doc.setLineWidth(0.2);
  doc.line(LEFT, y + height, RIGHT, y + height);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  ink(doc, BLACK);
  doc.text(lines, LEFT + 3, y + 5);
  doc.text(String(item.quantity), QTY_X, y + 5, { align: "center" });
  doc.text(item.amount, RIGHT - 3, y + 5, { align: "right" });
  return height;
}

/** Subtotal, VAT and fee rows plus the black total bar. Returns the height used. */
export function drawTotals(
  doc: jsPDF,
  y: number,
  totals: { subtotal: number; vat: number; fee: number },
  paid: string,
) {
  const x = RIGHT - 80;
  let top = y;
  const row = (label: string, value: string) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    ink(doc, BODY);
    doc.text(label, x, top + 4);
    doc.text(value, RIGHT, top + 4, { align: "right" });
    top += 6;
  };
  row("Subtotal", `$${formatUsdc(totals.subtotal)}`);
  row("VAT (16%)", `$${formatUsdc(totals.vat)}`);
  row("Transaction fee (1.6%)", `$${formatUsdc(totals.fee)}`);
  top += 2;
  fill(doc, BLACK);
  doc.rect(x - 2, top, 82, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  ink(doc, WHITE);
  doc.text("Total paid", x + 2, top + 6.6);
  doc.text(paid, RIGHT - 2, top + 6.6, { align: "right" });
  return top + 10 - y + 8;
}

/** Transaction signature and explorer link on a grey plate. Returns the height used. */
export function drawProof(
  doc: jsPDF,
  y: number,
  proof: { signature: string; explorerUrl: string | null },
) {
  doc.setFontSize(8);
  const width = RIGHT - LEFT - 12;
  const signature: string[] = doc.splitTextToSize(proof.signature, width);
  // The explorer URL is longer than a line (signature plus cluster), so it
  // wraps too; printed whole it ran off the page.
  const url: string[] = proof.explorerUrl
    ? doc.splitTextToSize(proof.explorerUrl, width)
    : [];
  const height = 10 + (signature.length + url.length) * 4;
  fill(doc, PLATE);
  doc.rect(LEFT, y, RIGHT - LEFT, height, "F");
  fill(doc, BLACK);
  doc.rect(LEFT, y, 1, height, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  ink(doc, MUTED);
  doc.text("PAYMENT PROOF", LEFT + 5, y + 4.5);
  doc.setFontSize(8);
  ink(doc, BODY);
  doc.text(signature, LEFT + 5, y + 9);
  if (proof.explorerUrl) {
    const urlTop = y + 9 + signature.length * 4;
    doc.text(url, LEFT + 5, urlTop);
    // The wrapped lines stay one clickable link.
    doc.link(LEFT + 5, urlTop - 3, width, url.length * 4, {
      url: proof.explorerUrl,
    });
  }
  return height + 8;
}

export const COLLECT_BOX_HEIGHT = 54;

/** Framed collection QR with the code printed beside it. */
export function drawCollection(
  doc: jsPDF,
  y: number,
  qrDataUrl: string,
  code: string,
) {
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.4);
  doc.rect(LEFT, y, RIGHT - LEFT, COLLECT_BOX_HEIGHT, "S");
  const qrSize = 42;
  doc.addImage(qrDataUrl, "PNG", LEFT + 6, y + 6, qrSize, qrSize);
  const textX = LEFT + qrSize + 14;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  ink(doc, BLACK);
  doc.text(i18n.t("ui.orderPdf.collectingInPerson"), textX, y + 12);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  ink(doc, BODY);
  doc.text(
    doc.splitTextToSize(
      i18n.t("ui.orderPdf.showThisToTheSeller"),
      RIGHT - textX - 6,
    ),
    textX,
    y + 18,
  );
  doc.setFontSize(7);
  ink(doc, MUTED);
  doc.text(i18n.t("ui.orderPdf.collectionCode").toUpperCase(), textX, y + 32);
  doc.setFontSize(9);
  ink(doc, BLACK);
  doc.text(doc.splitTextToSize(code, RIGHT - textX - 6), textX, y + 37);
}
