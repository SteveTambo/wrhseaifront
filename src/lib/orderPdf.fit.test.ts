import { beforeAll, describe, expect, it, vi } from "vitest";

// A 1x1 PNG, so QR codes need no canvas.
const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
vi.mock("qrcode", () => {
  const toDataURL = async () => PNG;
  return { default: { toDataURL }, toDataURL };
});

// Regression: jsPDF never clips or wraps, so any string it was not told to
// fit runs off the page (the receipt's explorer URL did) or over its
// neighbour (a wrapped item title covered the quantity). Every line every
// PDF prints is recorded with its real width and must stay on the page and
// clear of the other text on its row.
type Line = {
  text: string;
  left: number;
  right: number;
  y: number;
  baseline: number;
};
const printed = vi.hoisted(() => ({
  lines: [] as Line[],
  pageWidth: 0,
  pageHeight: 0,
}));

vi.mock("jspdf", async (importOriginal) => {
  const real = await importOriginal<typeof import("jspdf")>();
  class RecordingPdf extends real.jsPDF {
    constructor(...args: ConstructorParameters<typeof real.jsPDF>) {
      super(...args);
      const text = this.text.bind(this);
      this.text = ((
        value: string | string[],
        x: number,
        y: number,
        options?: import("jspdf").TextOptionsLight,
      ) => {
        printed.pageWidth = this.internal.pageSize.getWidth();
        printed.pageHeight = this.internal.pageSize.getHeight();
        const rows = Array.isArray(value) ? value : String(value).split("\n");
        rows.forEach((row, index) => {
          const width = this.getTextWidth(row);
          const left =
            options?.align === "right"
              ? x - width
              : options?.align === "center"
                ? x - width / 2
                : x;
          printed.lines.push({
            text: row,
            left,
            right: left + width,
            y: y + index * 100,
            baseline: y + index * this.getLineHeight() * 0.3528,
          });
        });
        return text(value, x, y, options);
      }) as typeof this.text;
    }
  }
  return { ...real, jsPDF: RecordingPdf, default: RecordingPdf };
});

// Production runs on devnet, whose Solscan link carries ?cluster=devnet: the
// longest link a receipt prints, and the one that ran off the page.
vi.mock("./solanaCluster", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./solanaCluster")>()),
  buildSolscanTxUrl: (signature: string) =>
    `https://solscan.io/tx/${signature}?cluster=devnet`,
}));

// A store logo pushes a ticket's whole layout down, as on a real ticket.
vi.mock("./orderPdfShared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./orderPdfShared")>()),
  loadLogoDataUrl: async (url?: string | null) =>
    url ? { dataUrl: PNG, ratio: 1 } : null,
}));

import { buildReceiptPdf, buildTicketsPdf } from "./orderPdf";

let lines: Line[] = [];
beforeAll(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
const reset = () => {
  printed.lines = [];
  lines = printed.lines;
};

// `margin`: the PDF's own side margin in mm (receipts print 20 to 190 mm on
// A4, tickets keep 10 mm clear), so text past the content edge fails even
// when it still lands on the paper.
function expectFits(margin: number) {
  lines = printed.lines;
  const edge = printed.pageWidth - margin + 0.01;
  for (const line of lines) {
    expect(line.left, line.text).toBeGreaterThanOrEqual(0);
    expect(line.right, line.text).toBeLessThanOrEqual(edge);
  }
  for (const a of lines)
    for (const b of lines)
      if (a !== b && a.y === b.y && a.left < b.left && a.text && b.text)
        expect(a.right, `${a.text} / ${b.text}`).toBeLessThanOrEqual(b.left);
}

const sig =
  "2uKrRDPZJvhjFrfS8GzYMrBQztBtrqXxkXr1pVvkTAA3ByHprGFUULg1jg8n7RZxZ7r4x5LAGEz7qTiW7We2u8R6";
const longBuyer = {
  name: "Wanjiru Nyambura Kamau-Odhiambo Wekesa Achieng Mutua the Second of Nairobi",
  email:
    "wanjiru.nyambura.kamau.odhiambo.the.second.receipts@a-very-long-company-domain-name.example.co.ke",
  address: "Plot 1234, Kenyatta Avenue, Old Mutual Building, 14th Floor",
  city: "Nairobi",
  country: "Kenya",
};
const base = {
  orderId: "b95015a6-3fe8-41b4-abd1-61c06db50cb9",
  date: new Date("2026-10-26T20:42:13Z"),
  paymentMethod: "USDC",
  txSignature: sig,
  totals: { subtotal: 150, vat: 0, fee: 0, total: 150 },
};

describe("every PDF stays on the page", () => {
  it("store fee receipt: the signature and explorer URL wrap", async () => {
    reset();
    await buildReceiptPdf({
      ...base,
      customer: { name: "WRHSE merchant" },
      items: [
        { title: "Public store annual fee", quantity: 1, unitPriceUsdc: 150 },
      ],
    });
    expect(lines.some((line) => line.text.startsWith("https://"))).toBe(true);
    expectFits(20);
  });

  it("order receipt: a long buyer, item and collection code", async () => {
    reset();
    await buildReceiptPdf({
      ...base,
      paymentMethod: "HBX",
      customer: longBuyer,
      collectionCode: "WR-7KQ9-ZX42-PLM3",
      items: [
        {
          title:
            "Handwoven kiondo basket with leather straps and beaded trim, extra large family size",
          size: "XL",
          quantity: 2,
          unitPriceUsdc: 45,
        },
      ],
    });
    expectFits(20);
  });

  it("EVM receipt: its explorer link wraps too", async () => {
    reset();
    await buildReceiptPdf({
      ...base,
      paymentChain: "evm:84532",
      txSignature: `0x${"ab12".repeat(16)}`,
      customer: longBuyer,
      items: [{ title: "Tee", quantity: 1, unitPriceUsdc: 150 }],
    });
    expectFits(20);
  });

  it("event and cinema tickets: long store, title, stage and buyer", async () => {
    for (const cinema of [false, true]) {
      reset();
      await buildTicketsPdf({
        ...base,
        customer: longBuyer,
        store: {
          name: "The Extraordinarily Long Named Events and Hospitality Collective of East Africa",
        },
        items: [{ title: "Show", quantity: 1, unitPriceUsdc: 150 }],
        tickets: [
          {
            code: "TK-9F2A-77QX-ZP01",
            productTitle:
              "Nairobi Jazz Night: the annual extended open-air festival edition with special guests and more",
            eventStage: cinema ? null : "EARLY_BIRD",
            eventDate: "2026-11-20T18:00:00Z",
            ...(cinema
              ? {
                  admissionKind: "CINEMA",
                  seat: "H12",
                  cinema: {
                    movieTitle: "Dune: Part Three",
                    auditorium:
                      "Screen 4 IMAX with Dolby Atmos and recliner seating",
                    venueAddress:
                      "Westgate Shopping Mall, Mwanzi Road, Westlands, Nairobi, Kenya",
                    timezone: "Africa/Nairobi",
                    startsAt: "2026-11-21T17:30:00Z",
                  },
                }
              : {}),
          },
        ],
      });

      expectFits(10);
      expectAboveBand();
    }
  });

  it("ticket links render on A5 and have clickable URL annotations", async () => {
    reset();
    const locationLink = "https://maps.example/secret-venue";
    const musicLink = "https://soundcloud.com/private-set";
    const { doc } = await buildTicketsPdf({
      ...base,
      customer: { name: "Ada" },
      store: { name: "VIPWC" },
      items: [{ title: "Gate pass", quantity: 1, unitPriceUsdc: 20 }],
      tickets: [
        {
          code: "TKT-LINKS",
          productTitle: "Gate pass",
          locationLink,
          musicLink,
        },
      ],
    });
    const text = lines.map((line) => line.text).join("\n");
    const pdf = doc.output();

    expect(printed.pageWidth).toBeCloseTo(148, 0);
    expect(text).toContain("LOCATION LINK");
    expect(text).toContain(locationLink);
    expect(text).toContain("MUSIC LINK");
    expect(text).toContain(musicLink);
    expect(pdf).toContain(`/URI (${locationLink})`);
    expect(pdf).toContain(`/URI (${musicLink})`);
    expectFits(10);
    expectAboveBand();
  });

  // Regression: a branded event ticket's last line ran into the black footer
  // band and was cut off.
  it("event ticket: nothing reaches the footer band, with a logo", async () => {
    for (const name of [undefined, longBuyer.name]) {
      reset();
      await buildTicketsPdf({
        ...base,
        customer: { name },
        store: { name: "Spark Nairobi Events", logoUrl: "https://logo" },
        items: [{ title: "Show", quantity: 1, unitPriceUsdc: 8.23 }],
        tickets: [
          {
            code: "8fc4zptcxEO9vYZoiv1BCQ",
            productTitle: "Open Mic Comedy Night",
            eventStage: "ADVANCE",
            eventDate: "2027-10-11T18:00:00Z",
          },
        ],
      });
      expectFits(10);
      expectAboveBand();
    }
  });
});

// Tickets end in an 8 mm black band; text must sit above it, descenders too.
function expectAboveBand() {
  const bandTop = printed.pageHeight - 8;
  for (const line of printed.lines.filter((l) => l.baseline > 25))
    expect(line.baseline + 1, line.text).toBeLessThanOrEqual(bandTop);
}
