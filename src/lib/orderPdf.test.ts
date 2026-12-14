import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../config", () => ({
  config: {
    publicSiteUrl: "https://www.wrhse.top/",
    solanaCluster: "mainnet",
    usdcToHbxRate: "10",
  },
}));

// A stand-in for jsPDF that records what gets drawn on each page.
const docs = vi.hoisted((): object[] => []);
vi.mock("jspdf", () => {
  class FakePdf {
    options: unknown;
    pages: string[][] = [[]];
    images: Array<{ data: string; page: number }> = [];
    links: string[] = [];
    internal = {
      pageSize: { getHeight: () => 297, getWidth: () => 105 },
    };
    fills?: string[];
    draws?: string[];
    constructor(options: unknown) {
      this.options = options;
      docs.push(this);
    }
    get page() {
      return this.pages[this.pages.length - 1];
    }
    text(value: string | string[]) {
      this.page.push(...(Array.isArray(value) ? value : [value]));
    }
    addPage() {
      this.pages.push([]);
    }
    addImage(data: string) {
      this.images.push({ data, page: this.pages.length });
    }
    splitTextToSize(value: string) {
      return [value];
    }
    getTextWidth() {
      return 0;
    }
    link(
      _x: number,
      _y: number,
      _width: number,
      _height: number,
      options: { url: string },
    ) {
      this.links.push(options.url);
    }
    setFontSize() {}
    setFont() {}
    setTextColor() {}
    setFillColor(...rgb: unknown[]) {
      (this.fills ??= []).push(rgb.join(","));
    }
    setDrawColor(...rgb: unknown[]) {
      (this.draws ??= []).push(rgb.join(","));
    }
    setLineWidth() {}
    rect() {}
    roundedRect() {}
    line() {}
  }
  return { default: FakePdf };
});

// QR images are recorded as the URL they encode.
const qr = vi.hoisted(() => ({
  toDataURL: vi.fn(async (url: string) => `qr:${url}`),
}));
vi.mock("qrcode", () => ({ default: qr, ...qr }));

import {
  buildReceiptPdf,
  buildTicketsPdf,
  CINEMA_PDF_COLORS,
  EVENT_PDF_COLORS,
  isStaleBuildError,
  loadLogoDataUrl,
} from "./orderPdf";

// The jsPDF fake's shape, which the tests read back.
type FakeDoc = {
  options: unknown;
  pages: string[][];
  images: Array<{ data: string; page: number }>;
  links: string[];
  fills?: string[];
  draws?: string[];
};
type ReceiptInput = Parameters<typeof buildReceiptPdf>[0];
type TicketsInput = Parameters<typeof buildTicketsPdf>[0];

// Hand the tests the fake's shape and accept the partial order fixtures
// the tests build.
const receipt = async (input: object) => {
  const { doc, filename } = await buildReceiptPdf(input as ReceiptInput);
  return { doc: doc as unknown as FakeDoc, filename };
};
const tickets = async (input: object) => {
  const { doc, filename } = await buildTicketsPdf(input as TicketsInput);
  return { doc: doc as unknown as FakeDoc, filename };
};

const allText = (doc: FakeDoc) => doc.pages.flat().join("\n");

const order = (overrides = {}) => ({
  orderId: "ord_42",
  date: new Date("2026-10-02T09:00:00Z"),
  paymentMethod: "USDC",
  txSignature: "5pe6ADnP",
  customer: {
    name: "Ada",
    email: "ada@example.com",
    city: "Nairobi",
    country: "Kenya",
  },
  items: [{ title: "Iced coffee", quantity: 2, unitPriceUsdc: 3.5 }],
  totals: { subtotal: 7, vat: 1.12, fee: 0.11, total: 8.23 },
  collectionCode: "COL-ABC123",
  ...overrides,
});

beforeEach(() => {
  docs.length = 0;
  qr.toDataURL.mockClear();
});

describe("buildReceiptPdf", () => {
  it("prints the order, buyer, items and totals", async () => {
    const { doc, filename } = await receipt(order());
    const text = allText(doc);

    expect(filename).toBe("wrhse-receipt-ord_42.pdf");
    expect(text).toContain("ord_42");
    expect(text).toContain("PAID WITH");
    expect(text).toContain("USDC");
    expect(text).toContain("ada@example.com");
    expect(text).toContain("Nairobi, Kenya");
    expect(text).toContain("Iced coffee");
    expect(text).toContain("$7");
    expect(text).toContain("VAT (16%)");
    expect(text).toContain("$1.12");
    expect(text).toContain("Transaction fee (1.6%)");
    expect(text).toContain("$0.11");
    expect(text).toContain("$7");
    expect(text).toContain("Total paid");
    expect(text).toContain("8.23 USDC");
  });

  it("brands the page with the wrhse wordmark and a black header, with no red rule", async () => {
    const { doc } = await receipt(order());
    const text = allText(doc);
    expect(text).toContain("wrhse");
    expect(text).toContain("WRHSE RECEIPT");
    expect(text).toContain("PAID");
    expect(doc.fills).toContain("0,0,0");
    expect(doc.fills).not.toContain("217,45,45");
  });

  it("draws the wrhse logo image when the icon loads", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      blob: async () =>
        new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }),
    }));
    try {
      const { doc } = await receipt(order({ collectionCode: null }));
      expect(doc.images).toHaveLength(1);
      expect(doc.images[0].data.startsWith("data:image/png")).toBe(true);
      // The logo replaces the typed wordmark: the first thing drawn is the title.
      expect(doc.pages[0][0]).toBe("WRHSE RECEIPT");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("links the transaction on Solscan", async () => {
    const { doc } = await receipt(order());
    expect(allText(doc)).toContain("https://solscan.io/tx/5pe6ADnP");
  });

  it("shows the HBX amount actually paid for an HBX order", async () => {
    const { doc } = await receipt(order({ paymentMethod: "HBX" }));
    expect(allText(doc)).toContain("82.30 HBX");
  });

  it("adds a collection QR that opens the public /collect page, with the code as text", async () => {
    const { doc } = await receipt(order());

    expect(qr.toDataURL).toHaveBeenCalledWith(
      "https://www.wrhse.top/collect/COL-ABC123",
      expect.any(Object),
    );
    expect(doc.images.map((i) => i.data)).toEqual([
      "qr:https://www.wrhse.top/collect/COL-ABC123",
    ]);
    expect(allText(doc)).toContain("COL-ABC123");
  });

  it("skips the QR entirely when the order has no collection code", async () => {
    const { doc } = await receipt(order({ collectionCode: null }));
    expect(qr.toDataURL).not.toHaveBeenCalled();
    expect(doc.images).toEqual([]);
    expect(allText(doc)).not.toContain("Collecting in person");
  });

  it("moves the QR to a new page instead of splitting it after a long item list", async () => {
    const items = Array.from({ length: 30 }, (_, i) => ({
      title: `Item ${i}`,
      quantity: 1,
      unitPriceUsdc: 1,
    }));
    const { doc } = await receipt(order({ items }));

    expect(doc.pages.length).toBeGreaterThan(1);
    const qrPage = doc.images[0].page;
    expect(doc.pages[qrPage - 1]).toContain("Collecting in person");
  });
});

describe("buildTicketsPdf", () => {
  const ticketOrder = (overrides = {}) => ({
    orderId: "ord_7",
    date: "2026-10-02T09:00:00Z",
    customer: { name: "Ada" },
    paymentMethod: "USDC",
    totals: { total: 20 },
    items: [
      { title: "Gate pass", eventStage: "early_bird", eventDate: "2026-10-10" },
    ],
    tickets: [
      { code: "TKT-1", productTitle: "Gate pass" },
      { code: "TKT-2", productTitle: "Gate pass" },
    ],
    store: { name: "VIPWC" },
    ...overrides,
  });

  it("prints one A6 page per ticket, each with its own QR and code", async () => {
    const { doc, filename } = await tickets(ticketOrder());

    expect(filename).toBe("wrhse-tickets-ord_7.pdf");
    expect(doc.options).toEqual({ unit: "mm", format: "a6" });
    expect(doc.pages).toHaveLength(2);
    expect(doc.pages[0]).toContain("TKT-1");
    expect(doc.pages[1]).toContain("TKT-2");
    expect(doc.pages[0]).toContain("Ticket 1 of 2");
    expect(doc.images.map((i) => i.page)).toEqual([1, 2]);
  });

  it("encodes a /verify URL carrying the event date from the matching item", async () => {
    await tickets(ticketOrder());
    expect(qr.toDataURL).toHaveBeenCalledWith(
      "https://www.wrhse.top/verify/TKT-1?date=2026-10-10",
      expect.any(Object),
    );
  });

  it("labels the ticket stage and names the organiser when there is no logo", async () => {
    const { doc } = await tickets(ticketOrder());
    expect(doc.pages[0]).toContain("Ticket stage: Early bird");
    expect(doc.pages[0]).toContain("VIPWC");
  });

  it("prints styled, clickable private location and music links on an A5 ticket", async () => {
    const locationLink = "https://maps.example/secret-venue";
    const musicLink = "https://soundcloud.com/private-set";
    const { doc } = await tickets(
      ticketOrder({
        tickets: [
          {
            code: "TKT-LINKS",
            productTitle: "Gate pass",
            locationLink,
            musicLink,
          },
        ],
      }),
    );

    expect(doc.options).toEqual({ unit: "mm", format: "a5" });
    expect(allText(doc)).toContain("LOCATION LINK");
    expect(allText(doc)).toContain(locationLink);
    expect(allText(doc)).toContain("MUSIC LINK");
    expect(allText(doc)).toContain(musicLink);
    expect(doc.links).toEqual([locationLink, musicLink]);
    expect(doc.fills).toContain(EVENT_PDF_COLORS.tint.join(","));
    expect(doc.draws).toContain(EVENT_PDF_COLORS.accent.join(","));
  });

  it("leaves the stage out when it is unknown", async () => {
    const { doc } = await tickets(
      ticketOrder({
        items: [],
        tickets: [{ code: "TKT-9", productTitle: "Gate pass" }],
      }),
    );
    expect(allText(doc)).not.toContain("Ticket stage:");
    expect(qr.toDataURL).toHaveBeenCalledWith(
      "https://www.wrhse.top/verify/TKT-9?date=",
      expect.any(Object),
    );
  });
});

describe("buildTicketsPdf: cinema tickets", () => {
  const PURPLE = CINEMA_PDF_COLORS.accent.join(",");
  const BLACK = CINEMA_PDF_COLORS.black.join(",");
  const RED = EVENT_PDF_COLORS.accent.join(",");
  const cinema = {
    movieTitle: "Midnight Reel",
    auditorium: "Screen 2",
    venueAddress: "Kenyatta Avenue",
    timezone: "Africa/Nairobi",
    startsAt: "2030-01-01T16:30:00Z",
  };
  const cinemaOrder = () => ({
    orderId: "ord_9",
    date: "2026-10-02T09:00:00Z",
    customer: { name: "Ada" },
    paymentMethod: "USDC",
    totals: { total: 8 },
    items: [{ title: "Midnight Reel", cinema }],
    tickets: [
      {
        code: "CIN-1",
        productTitle: "Midnight Reel",
        admissionKind: "CINEMA",
        cinema,
      },
    ],
    store: { name: "Reel House" },
  });

  it("is purple and black, with the screening details on the ticket", async () => {
    const { doc } = await tickets(cinemaOrder());

    expect(doc.fills).toContain(BLACK);
    expect(doc.fills).toContain(PURPLE);
    expect(doc.draws).toContain(PURPLE);
    expect(doc.pages[0]).toContain("CINEMA  ·  ADMIT ONE");
    expect(allText(doc)).toContain("Midnight Reel");
    expect(allText(doc)).toContain("Screen 2");
  });

  it("is not drawn in the event colours", async () => {
    const { doc } = await tickets(cinemaOrder());
    expect(doc.fills).not.toContain(RED);
    expect(doc.draws).not.toContain(RED);
  });
});

describe("buildTicketsPdf: event tickets", () => {
  const PURPLE = CINEMA_PDF_COLORS.accent.join(",");
  const RED = EVENT_PDF_COLORS.accent.join(",");
  const BLACK = EVENT_PDF_COLORS.black.join(",");
  const eventOrder = () => ({
    orderId: "ord_7",
    date: "2026-10-02T09:00:00Z",
    customer: { name: "Ada" },
    paymentMethod: "USDC",
    totals: { total: 20 },
    items: [{ title: "Gate pass", eventStage: "early_bird" }],
    tickets: [{ code: "TKT-1", productTitle: "Gate pass" }],
    store: { name: "VIPWC" },
  });

  it("uses the cinema layout in red and black", async () => {
    const { doc } = await tickets(eventOrder());

    expect(doc.fills).toContain(BLACK);
    expect(doc.fills).toContain(RED);
    expect(doc.draws).toContain(RED);
    expect(doc.pages[0]).toContain("EVENT  ·  ADMIT ONE");
  });

  it("never uses the cinema purple", async () => {
    const { doc } = await tickets(eventOrder());
    expect(doc.fills).not.toContain(PURPLE);
    expect(doc.draws).not.toContain(PURPLE);
  });

  it("keeps the stage, organiser and code on the ticket", async () => {
    const { doc } = await tickets(eventOrder());
    expect(doc.pages[0]).toContain("Ticket stage: Early bird");
    expect(doc.pages[0]).toContain("VIPWC");
    expect(doc.pages[0]).toContain("TKT-1");
  });
});

describe("loadLogoDataUrl", () => {
  const RealImage = globalThis.Image;
  afterEach(() => {
    globalThis.Image = RealImage;
  });

  it("returns null without a URL", async () => {
    expect(await loadLogoDataUrl(null)).toBeNull();
  });

  it("returns null when the logo fails to load, so the ticket prints unbranded", async () => {
    globalThis.Image = class {
      onerror!: () => void;
      set src(_value: string) {
        queueMicrotask(() => this.onerror());
      }
    } as unknown as typeof Image;
    expect(
      await loadLogoDataUrl("https://res.cloudinary.com/demo/logo.png"),
    ).toBeNull();
  });
});

describe("isStaleBuildError", () => {
  it("recognises a module that a newer deploy removed", () => {
    expect(
      isStaleBuildError(
        new TypeError(
          "Failed to fetch dynamically imported module: https://www.wrhse.top/assets/jspdf.es.min-old.js",
        ),
      ),
    ).toBe(true);
    expect(
      isStaleBuildError(new TypeError("Importing a module script failed.")),
    ).toBe(true);
    expect(isStaleBuildError(new Error("buyer is undefined"))).toBe(false);
  });
});
