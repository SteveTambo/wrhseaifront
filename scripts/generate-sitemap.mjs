// Runs after `vite build` and replaces dist/sitemap.xml with one that also
// lists live products and stores, fetched from wrhseapi at build time. If
// the API can't be reached it warns and keeps the static sitemap rather
// than failing the build.
import { writeFileSync, existsSync } from "node:fs";
import { config } from "dotenv";
import { recordCatalogGeneration } from "./catalog-generation-status.mjs";
import { fetchAllProducts } from "../src/lib/catalogPages.ts";

config({ path: ".env.production" });

const API_URL = process.env.VITE_API_URL || "https://api.wrhse.top/api";
const SITE_URL = "https://www.wrhse.top";

// Same static entries as public/sitemap.xml, since this replaces it.
const STATIC_URLS = [
  { loc: "/", changefreq: "daily", priority: "1.0" },
  { loc: "/what-is-wrhse", changefreq: "monthly", priority: "0.8" },
  { loc: "/what-is-ivana", changefreq: "monthly", priority: "0.6" },
  { loc: "/agentic-ai-integration", changefreq: "monthly", priority: "0.6" },
  { loc: "/area/fashion", changefreq: "daily", priority: "0.7" },
  { loc: "/area/merchandise", changefreq: "daily", priority: "0.7" },
  { loc: "/area/accessories", changefreq: "daily", priority: "0.7" },
  { loc: "/area/beauty", changefreq: "daily", priority: "0.7" },
  { loc: "/area/food", changefreq: "daily", priority: "0.7" },
  { loc: "/area/cinema", changefreq: "daily", priority: "0.7" },
  { loc: "/area/events", changefreq: "daily", priority: "0.7" },
  { loc: "/area/books-and-comics", changefreq: "daily", priority: "0.7" },
  {
    loc: "/area/wholesale-and-supplies",
    changefreq: "daily",
    priority: "0.7",
  },
  { loc: "/contact", changefreq: "yearly", priority: "0.3" },
  { loc: "/terms", changefreq: "yearly", priority: "0.1" },
  { loc: "/privacy", changefreq: "yearly", priority: "0.1" },
  { loc: "/eula", changefreq: "yearly", priority: "0.1" },
];

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// A missing or unparseable date is left out rather than failing the build.
function validLastmod(value) {
  return !!value && !Number.isNaN(new Date(value).getTime());
}

function urlEntry({ loc, changefreq, priority, lastmod }) {
  return [
    "  <url>",
    `    <loc>${xmlEscape(SITE_URL + loc)}</loc>`,
    validLastmod(lastmod)
      ? `    <lastmod>${new Date(lastmod).toISOString()}</lastmod>`
      : null,
    changefreq ? `    <changefreq>${changefreq}</changefreq>` : null,
    priority ? `    <priority>${priority}</priority>` : null,
    "  </url>",
  ]
    .filter(Boolean)
    .join("\n");
}

async function fetchJson(path) {
  const res = await fetch(`${API_URL}${path}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return res.json();
}

async function main() {
  if (!existsSync("dist")) {
    console.warn(
      "generate-sitemap: no dist/ directory -- run this after `vite build`. Skipping.",
    );
    return;
  }

  let products = [];
  let stores = [];
  try {
    [products, stores] = await Promise.all([
      fetchAllProducts(fetchJson),
      fetchJson("/stores").then((r) => (Array.isArray(r?.data) ? r.data : [])),
    ]);
  } catch (err) {
    console.warn(
      `generate-sitemap: couldn't reach wrhseapi (${err.message}). ` +
        "Leaving dist/sitemap.xml as the static-only copy from public/.",
    );
    return;
  }

  const dynamicUrls = [
    ...stores.map((s) => ({
      loc: `/store/${s.tenantSlug}`,
      changefreq: "daily",
      priority: "0.6",
      lastmod: s.updatedAt,
    })),
    ...products.map((p) => ({
      loc: `/product/${p.id}`,
      changefreq: "weekly",
      priority: "0.5",
      lastmod: p.updatedAt,
    })),
  ];

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...STATIC_URLS, ...dynamicUrls].map(urlEntry).join("\n") +
    "\n</urlset>\n";

  writeFileSync("dist/sitemap.xml", xml);
  recordCatalogGeneration("sitemap", {
    stores: stores.length,
    products: products.length,
  });
  console.log(
    `generate-sitemap: wrote dist/sitemap.xml with ${STATIC_URLS.length} static + ` +
      `${stores.length} store + ${products.length} product URLs.`,
  );
}

main().catch((err) => {
  console.warn(
    `generate-sitemap: failed (${err?.message}). Keeping the static sitemap.`,
  );
});
