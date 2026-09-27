// Runs after `vite build` (see package.json's "build" script) and
// overwrites dist/sitemap.xml — which vite's own build already copied
// verbatim from public/sitemap.xml — with a fuller one that also lists
// every live product and store.
//
// public/sitemap.xml can only ever hold the static routes: it ships with
// the app, so it has no way to know what a merchant listed after the last
// deploy. This script runs at BUILD time instead, when there's a real
// network path to wrhseapi, and asks it directly.
//
// Deliberately best-effort: if the API is unreachable from wherever this
// build is running (a flaky network, an outage), it logs a warning and
// leaves dist/sitemap.xml as the static copy vite already produced,
// rather than failing the whole site build over a sitemap.
import { writeFileSync, existsSync } from "node:fs";
import { config } from "dotenv";
import { recordCatalogGeneration } from "./catalog-generation-status.mjs";

config({ path: ".env.production" });

const API_URL = process.env.VITE_API_URL || "https://api.wrhse.top/api";
const SITE_URL = "https://www.wrhse.top";

// Mirrors public/sitemap.xml's own static entries — kept here too since
// this script *replaces* that file's dist/ copy rather than appending to
// it, and there is no reason to fetch what's already known statically.
const STATIC_URLS = [
  { loc: "/", changefreq: "daily", priority: "1.0" },
  { loc: "/what-is-wrhse", changefreq: "monthly", priority: "0.8" },
  { loc: "/area/fashion", changefreq: "daily", priority: "0.7" },
  { loc: "/area/merchandise", changefreq: "daily", priority: "0.7" },
  { loc: "/area/accessories", changefreq: "daily", priority: "0.7" },
  { loc: "/area/beauty", changefreq: "daily", priority: "0.7" },
  { loc: "/area/food", changefreq: "daily", priority: "0.7" },
  { loc: "/area/events", changefreq: "daily", priority: "0.7" },
  { loc: "/contact", changefreq: "yearly", priority: "0.3" },
  { loc: "/signup", changefreq: "yearly", priority: "0.5" },
  { loc: "/terms", changefreq: "yearly", priority: "0.1" },
  { loc: "/privacy", changefreq: "yearly", priority: "0.1" },
];

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function urlEntry({ loc, changefreq, priority, lastmod }) {
  return [
    "  <url>",
    `    <loc>${xmlEscape(SITE_URL + loc)}</loc>`,
    lastmod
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
    // Every approved store's products in one page -- find()'s default
    // cap is 100 (see product.controller.js), so this has to ask
    // explicitly for more than the catalogue could plausibly hold.
    [products, stores] = await Promise.all([
      fetchJson("/products?pageSize=5000").then((r) => r.data),
      fetchJson("/stores").then((r) => r.data),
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

main();
