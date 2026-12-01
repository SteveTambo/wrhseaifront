import { createServer } from "node:http";

const savedAt = (daysAgo) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

let items = [
  {
    type: "product",
    id: "demo-reverence-tee",
    title: "Reverence Graphic Tee",
    storeName: "Nia Studio",
    category: "GRAPHIC TEE · STREETWEAR",
    price: 48,
    oldPrice: 58,
    image: "/img/hero-4-800.webp",
    imageAlt: "Back view of a model wearing a black graphic T-shirt",
    savedAt: savedAt(2),
    location: "Mombasa, Kenya",
    groupId: "mock-group-general",
    quantity: 24,
    availability: "IN_STOCK",
  },
  {
    type: "product",
    id: "demo-sunday-set",
    title: "Two-Tone Windbreaker",
    storeName: "Moyo Atelier",
    category: "OUTERWEAR · READY TO SHIP",
    price: 72,
    oldPrice: null,
    image: "/img/tile-fashion-nike-jacket.webp",
    imageAlt: "A two-tone zip-up jacket on a pale background",
    savedAt: savedAt(1),
    location: "Nairobi, Kenya",
    groupId: "mock-group-general",
    quantity: 5,
    availability: "IN_STOCK",
  },
  {
    type: "product",
    id: "demo-sculpted-vase",
    title: "Courtyard Garden Print",
    storeName: "Earth & Form",
    category: "LIMITED PRINT · HOME",
    price: 36.5,
    oldPrice: null,
    image: "/img/category-muse-10.webp",
    imageAlt: "Illustrated courtyard garden with a flowering tree",
    savedAt: savedAt(4),
    location: "Accra, Ghana",
    groupId: "mock-group-general",
    quantity: 0,
    availability: "OUT_OF_STOCK",
  },
  {
    type: "product",
    id: "demo-mwezi-earrings",
    title: "Silver Tennis Necklace",
    storeName: "Kito Objects",
    category: "GEMSTONE · JEWELLERY",
    price: 31.25,
    oldPrice: 38,
    image: "/img/tile-accessories-necklace-red.webp",
    imageAlt: "Silver gemstone tennis necklace on a red background",
    savedAt: savedAt(3),
    location: "Kigali, Rwanda",
    groupId: "mock-group-general",
    quantity: 12,
    availability: "IN_STOCK",
  },
  {
    type: "store",
    id: "demo-nia-studio",
    tenantSlug: "nia-studio",
    name: "Nia Studio",
    description: "Independent fashion and handcrafted accessories.",
    logoUrl: null,
    bannerUrl: "/img/hero-4-800.webp",
    savedAt: savedAt(1),
    location: "Mombasa, Kenya",
    areaName: "Fashion",
  },
  {
    type: "store",
    id: "demo-earth-and-form",
    tenantSlug: "earth-and-form",
    name: "Earth & Form",
    description: "Thoughtful objects and art for everyday spaces.",
    logoUrl: null,
    bannerUrl: "/img/category-muse-10.webp",
    savedAt: savedAt(3),
    location: "Accra, Ghana",
    areaName: "Home & Living",
  },
];
let groups = [{ id: "mock-group-general", name: "General" }];
let nextGroupId = 1;

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  response.setHeader("Content-Type", "application/json; charset=utf-8");

  if (
    request.method === "GET" &&
    url.pathname === "/wishlist/discount-preview"
  ) {
    response.writeHead(200);
    response.end(
      JSON.stringify({
        data: {
          id: 9001,
          title: "Reverence Graphic Tee",
          description:
            "A heavyweight cotton tee with original artwork, made for everyday wear.",
          img: "/img/hero-4-800.webp",
          price: 80,
          discountPercent: 25,
          quantity: 24,
          vendor: "Nia Studio",
          tenantSlug: "nia-studio",
        },
      }),
    );
    return;
  }

  if (
    request.method === "GET" &&
    url.pathname === "/wishlist/storefront-preview"
  ) {
    response.writeHead(200);
    response.end(
      JSON.stringify({
        data: {
          store: {
            id: 7901,
            tenantSlug: "nia-studio",
            name: "Nia Studio",
            description:
              "Independent pieces, thoughtfully made for everyday life.",
            logoUrl: "/img/category-muse-07.webp",
            bannerUrl: "/img/hero-4-800.webp",
            locationCity: "Mombasa",
            locationCountry: "Kenya",
            isPublic: true,
            status: "APPROVED",
          },
          products: [
            {
              id: 9001,
              title: "Reverence Graphic Tee",
              img: "/img/hero-4-800.webp",
              price: 80,
              discountPercent: 25,
              quantity: 24,
              vendor: "Nia Studio",
              tenantSlug: "nia-studio",
            },
            {
              id: 9002,
              title: "Coastline Woven Tote",
              img: "/img/category-muse-07.webp",
              price: 48,
              quantity: 12,
              vendor: "Nia Studio",
              tenantSlug: "nia-studio",
            },
            {
              id: 9003,
              title: "Mwezi Silver Necklace",
              img: "/img/tile-accessories-necklace-red.webp",
              price: 62,
              discountPercent: 15,
              quantity: 8,
              vendor: "Nia Studio",
              tenantSlug: "nia-studio",
            },
          ],
        },
      }),
    );
    return;
  }

  if (request.method === "GET" && url.pathname === "/wishlist/groups") {
    response.writeHead(200);
    response.end(JSON.stringify({ data: groups }));
    return;
  }

  if (request.method === "POST" && url.pathname === "/wishlist/groups") {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      let candidate;
      try {
        candidate = JSON.parse(body);
      } catch {
        response.writeHead(400);
        response.end(JSON.stringify({ error: "Invalid wishlist group." }));
        return;
      }

      const name =
        typeof candidate?.name === "string" ? candidate.name.trim() : "";
      if (!name || name.length > 40) {
        response.writeHead(400);
        response.end(JSON.stringify({ error: "Invalid wishlist group." }));
        return;
      }

      const canonicalName = name.toLowerCase() === "general" ? "General" : name;
      const existing = groups.find(
        (group) => group.name.toLowerCase() === canonicalName.toLowerCase(),
      );
      if (existing) {
        response.writeHead(200);
        response.end(JSON.stringify({ data: existing }));
        return;
      }

      const group = {
        id: `mock-group-${nextGroupId++}`,
        name: canonicalName,
      };
      groups = [...groups, group];
      response.writeHead(201);
      response.end(JSON.stringify({ data: group }));
    });
    return;
  }

  if (request.method === "GET" && url.pathname === "/wishlist") {
    response.writeHead(200);
    response.end(JSON.stringify({ data: items }));
    return;
  }

  if (request.method === "POST" && url.pathname === "/wishlist") {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      let candidate;
      try {
        candidate = JSON.parse(body);
      } catch {
        response.writeHead(400);
        response.end(JSON.stringify({ error: "Invalid wishlist item." }));
        return;
      }

      const validProduct =
        candidate?.type === "product" &&
        typeof candidate.id === "string" &&
        typeof candidate.title === "string" &&
        typeof candidate.price === "number";
      const validStore =
        candidate?.type === "store" &&
        typeof candidate.id === "string" &&
        typeof candidate.tenantSlug === "string" &&
        typeof candidate.name === "string";
      if (!validProduct && !validStore) {
        response.writeHead(400);
        response.end(JSON.stringify({ error: "Invalid wishlist item." }));
        return;
      }

      const savedItem = {
        ...candidate,
        ...(candidate.type === "product" && {
          groupId: "mock-group-general",
        }),
        savedAt: new Date().toISOString(),
      };
      items = [
        savedItem,
        ...items.filter(
          (item) => item.type !== savedItem.type || item.id !== savedItem.id,
        ),
      ];
      response.writeHead(201);
      response.end(JSON.stringify({ data: savedItem }));
    });
    return;
  }

  const groupPath = url.pathname.match(/^\/wishlist\/product\/([^/]+)\/group$/);
  if (request.method === "PATCH" && groupPath) {
    const encodedId = groupPath[1];
    let productId;
    try {
      productId = decodeURIComponent(encodedId);
    } catch {
      response.writeHead(400);
      response.end(JSON.stringify({ error: "Invalid wishlist item id." }));
      return;
    }

    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      let candidate;
      try {
        candidate = JSON.parse(body);
      } catch {
        response.writeHead(400);
        response.end(JSON.stringify({ error: "Invalid wishlist group." }));
        return;
      }

      const group = groups.find((entry) => entry.id === candidate?.groupId);
      const item = items.find(
        (entry) => entry.type === "product" && entry.id === productId,
      );
      if (!group || !item) {
        response.writeHead(404);
        response.end(
          JSON.stringify({ error: "Wishlist group or item not found." }),
        );
        return;
      }

      item.groupId = group.id;
      response.writeHead(204);
      response.end();
    });
    return;
  }

  const itemPath = url.pathname.match(/^\/wishlist\/(product|store)\/([^/]+)$/);
  if (request.method === "DELETE" && itemPath) {
    const [, itemType, encodedId] = itemPath;
    let decodedId;
    try {
      decodedId = decodeURIComponent(encodedId);
    } catch {
      response.writeHead(400);
      response.end(JSON.stringify({ error: "Invalid wishlist item id." }));
      return;
    }
    const remaining = items.filter(
      (item) => item.type !== itemType || item.id !== decodedId,
    );
    if (remaining.length === items.length) {
      response.writeHead(404);
      response.end(JSON.stringify({ error: "Wishlist item not found." }));
      return;
    }

    items = remaining;
    response.writeHead(204);
    response.end();
    return;
  }

  response.writeHead(404);
  response.end(JSON.stringify({ error: "Not found." }));
});

const port = Number(process.env.WRHSE_WISHLIST_MOCK_PORT || 4178);
server.listen(port, "127.0.0.1", () => {
  console.log(`Wishlist mock API listening on http://127.0.0.1:${port}`);
});
