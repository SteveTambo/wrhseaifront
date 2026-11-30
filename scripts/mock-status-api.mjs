import { createServer } from "node:http";

const DAY_MS = 24 * 60 * 60 * 1000;
const MOCK_START = Date.parse("2026-01-01T00:00:00.000Z");
const areas = [
  {
    id: 1,
    slug: "food",
    name: "Food",
    base: 14.8,
    drift: 0.004,
    baseQuantity: 42,
    quantityDrift: -0.015,
  },
  {
    id: 2,
    slug: "fashion",
    name: "Fashion",
    base: 82.4,
    drift: 0.012,
    baseQuantity: 58,
    quantityDrift: -0.025,
  },
  {
    id: 3,
    slug: "accessories",
    name: "Accessories",
    base: 35.2,
    drift: 0.001,
    baseQuantity: 36,
    quantityDrift: -0.008,
  },
  {
    id: 4,
    slug: "beauty",
    name: "Beauty",
    base: 26.4,
    drift: -0.003,
    baseQuantity: 64,
    quantityDrift: -0.03,
  },
  {
    id: 5,
    slug: "books-and-comics",
    name: "Books and Comics",
    base: 18.9,
    drift: -0.006,
    baseQuantity: 27,
    quantityDrift: 0.006,
  },
];

function pricePoints(area, days, today) {
  return Array.from({ length: days }, (_, index) => {
    const daysAgo = days - index - 1;
    const date = new Date(today.getTime() - daysAgo * DAY_MS);
    const dayIndex = Math.floor((date.getTime() - MOCK_START) / DAY_MS);
    const cycle = Math.sin((dayIndex + area.id * 2) / 4.2) * area.base * 0.025;
    const smallerCycle =
      Math.cos((dayIndex + area.id * 5) / 2.8) * area.base * 0.009;
    const averagePrice =
      Math.round(
        (area.base + area.drift * dayIndex + cycle + smallerCycle) * 100,
      ) / 100;
    const quantityCycle =
      Math.cos((dayIndex + area.id * 3) / 5.4) * area.baseQuantity * 0.08;
    const averageQuantity =
      Math.round(
        (area.baseQuantity + area.quantityDrift * dayIndex + quantityCycle) *
          10,
      ) / 10;
    const productCount =
      34 + area.id * 11 + ((dayIndex * 7 + area.id * 3) % 17);
    return {
      date: date.toISOString().slice(0, 10),
      averagePrice,
      productCount,
      averageQuantity,
      quantityCount: Math.max(1, productCount - ((dayIndex + area.id) % 6)),
    };
  });
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");

  if (request.method === "GET" && url.pathname === "/areas") {
    response.writeHead(200);
    response.end(
      JSON.stringify({
        data: areas.map(({ id, slug, name }) => ({
          id,
          slug,
          name,
          imageUrl: null,
        })),
      }),
    );
    return;
  }

  if (request.method === "GET" && url.pathname === "/status") {
    response.writeHead(200);
    response.end(
      JSON.stringify({
        generatedAt: new Date().toISOString(),
        wrhse: { state: "operational", incidents: [] },
        ivana: { state: "operational", incidents: [] },
      }),
    );
    return;
  }

  if (request.method === "GET" && url.pathname === "/status/price-trends") {
    const rawDays = url.searchParams.get("days") ?? "30";
    const days = Number(rawDays);
    if (![7, 30, 90, 365].includes(days)) {
      response.writeHead(400);
      response.end(
        JSON.stringify({
          error: {
            code: "INVALID_PRICE_TREND_RANGE",
            message: "Choose a price trend range of 7, 30, 90, or 365 days.",
          },
        }),
      );
      return;
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    response.writeHead(200);
    response.end(
      JSON.stringify({
        generatedAt: new Date().toISOString(),
        currency: "USDC",
        areas: areas.map(({ id, slug, name, ...series }) => {
          const points = pricePoints({ ...series, id }, days, today);
          return {
            id,
            slug,
            name,
            productCount: points.at(-1)?.productCount ?? 0,
            points,
          };
        }),
      }),
    );
    return;
  }

  response.writeHead(404);
  response.end(JSON.stringify({ error: "Not found." }));
});

const port = Number(process.env.WRHSE_STATUS_MOCK_PORT || 4180);
server.listen(port, "127.0.0.1", () => {
  console.log(`Status mock API listening on http://127.0.0.1:${port}`);
});
