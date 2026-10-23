// Runs after `vite build`: prerenders static and public routes with
// server-rendered markup, meta tags and JSON-LD.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { config } from "dotenv";
import { recordCatalogGeneration } from "./catalog-generation-status.mjs";
import { routeHeadTags, injectHeadTags } from "../src/lib/routeHead.js";
import { fetchAllProducts } from "../src/lib/catalogPages.ts";
import { productDescription, storeDescription } from "../src/lib/seoText.js";

// Set before importing entry-server.js. Emotion isn't bundled into the SSR
// build and reads NODE_ENV at runtime; unset, it adds debug labels to class
// names, which then differ from the client's and break hydration on every
// page.
process.env.NODE_ENV = "production";

config({ path: ".env.production" });

const API_URL = process.env.VITE_API_URL || "https://api.wrhse.top/api";
const SITE_URL = "https://www.wrhse.top";
const DEFAULT_IMAGE = "https://www.wrhse.top/og/wrhse-og-black.png";

const STATIC_ROUTES = [
  {
    path: "/",
    title: "WRHSE · Global Web3 Retail Platform on Solana",
    description:
      "A global Web3 retail business platform built on Solana using our own payments layer, the IVANA engine. Merchants sell ahead, buyers pay directly, and a QR receipt is scanned to collect, deliver or admit with payments settled instantly in stablecoins through native blockchain wallet integration.",
  },
  {
    path: "/what-is-wrhse",
    title: "What is WRHSE · WRHSE",
    description:
      "WRHSE is a global Web3 retail business platform built on Solana using our own payments layer, the IVANA engine. Merchants sell ahead, buyers pay directly, and a QR receipt is scanned to collect, deliver or admit with payments settled instantly in stablecoins through native blockchain wallet integration.",
  },
  {
    path: "/what-is-ivana",
    title: "What is IVANA · WRHSE",
    description:
      "IVANA is the non-custodial Solana payments engine behind WRHSE checkout. It prices, screens, builds and verifies every payment, and pays each party straight to its own wallet.",
  },
  {
    path: "/agentic-ai-integration",
    title: "Agentic AI Integration · WRHSE",
    description:
      "Connect Codex, Claude Code, and other MCP-compatible AI agents to WRHSE. Read store data, prepare product and event drafts, and choose whether to allow publishing.",
  },
  {
    path: "/area/fashion",
    title: "Fashion · WRHSE",
    description:
      "Browse Fashion storefronts on WRHSE — pay in USDC (or $HBX) straight from your own Solana wallet.",
  },
  {
    path: "/area/merchandise",
    title: "Merchandise · WRHSE",
    description:
      "Browse Merchandise storefronts on WRHSE — pay in USDC (or $HBX) straight from your own Solana wallet.",
  },
  {
    path: "/area/accessories",
    title: "Accessories · WRHSE",
    description:
      "Browse Accessories storefronts on WRHSE — pay in USDC (or $HBX) straight from your own Solana wallet.",
  },
  {
    path: "/area/beauty",
    title: "Beauty · WRHSE",
    description:
      "Browse Beauty storefronts on WRHSE — pay in USDC (or $HBX) straight from your own Solana wallet.",
  },
  {
    path: "/area/food",
    title: "Food · WRHSE",
    description:
      "Browse Food storefronts on WRHSE — pay in USDC (or $HBX) straight from your own Solana wallet.",
  },
  {
    path: "/area/cinema",
    title: "Cinema · WRHSE",
    description:
      "Find cinema screenings and buy movie tickets on WRHSE. Cinema snacks use a separate Food checkout.",
  },
  {
    path: "/area/books-and-comics",
    title: "Books and Comics · WRHSE",
    description:
      "Browse books, comics and graphic novels from independent bookshops on WRHSE.",
  },
  {
    path: "/area/events",
    title: "Events · WRHSE",
    description:
      "Browse Events storefronts on WRHSE — pay in USDC (or $HBX) straight from your own Solana wallet.",
  },
  {
    path: "/area/wholesale-and-supplies",
    title: "Wholesale and Supplies · WRHSE",
    description:
      "Browse wholesale and supply storefronts on WRHSE — pay in USDC (or $HBX) straight from your own Solana wallet.",
  },
  {
    path: "/contact",
    title: "Contact · WRHSE",
    description: "Get in touch with the WRHSE team.",
  },
  {
    path: "/terms",
    title: "Terms of Service · WRHSE",
    description:
      "Terms of Service governing use of the WRHSE marketplace and platform.",
  },
  {
    path: "/privacy",
    title: "Privacy Policy · WRHSE",
    description:
      "Privacy policy describing how WRHSE handles user information and self-custody data.",
  },
  {
    path: "/eula",
    title: "End User License Agreement · WRHSE",
    description:
      "End User License Agreement for WRHSE mobile application and web services.",
  },
];

async function fetchJson(endpoint) {
  const res = await fetch(`${API_URL}${endpoint}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`${endpoint} -> ${res.status}`);
  return res.json();
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Replaces a <meta> tag's content. \s+ because index.html wraps long tags
// across lines; a single-space pattern silently skipped og:description and
// twitter:description, so every page shared the homepage's.
function setMeta(html, attr, key, value) {
  const re = new RegExp(`<meta\\s+${attr}="${key}"\\s+content="[^"]*"`, "i");
  return html.replace(
    re,
    () => `<meta ${attr}="${key}" content="${escapeHtml(value)}"`,
  );
}

function removeMeta(html, attr, key) {
  const re = new RegExp(
    `\\s*<meta\\s+${attr}="${key}"\\s+content="[^"]*"\\s*/?>`,
    "i",
  );
  return html.replace(re, "");
}

function injectMeta(
  template,
  { title, description, url, image, imageAlt, ogType, jsonLd },
) {
  let html = template;

  if (title) {
    html = html.replace(
      /<title>[\s\S]*?<\/title>/i,
      () => `<title>${escapeHtml(title)}</title>`,
    );
    html = setMeta(html, "property", "og:title", title);
    html = setMeta(html, "name", "twitter:title", title);
  }

  if (description) {
    html = setMeta(html, "name", "description", description);
    html = setMeta(html, "property", "og:description", description);
    html = setMeta(html, "name", "twitter:description", description);
  }

  if (url) {
    html = html.replace(
      /<link rel="canonical" href="[^"]*"/i,
      () => `<link rel="canonical" href="${escapeHtml(url)}"`,
    );
    html = setMeta(html, "property", "og:url", url);
  }

  if (ogType) html = setMeta(html, "property", "og:type", ogType);

  if (image) {
    html = setMeta(html, "property", "og:image", image);
    html = setMeta(html, "property", "og:image:secure_url", image);
    html = setMeta(html, "name", "twitter:image", image);
  }

  // A product or store photo, not the square WRHSE icon the template
  // describes: drop the icon's type and size, show it large, and say what
  // it is.
  if (image && image !== DEFAULT_IMAGE) {
    for (const key of ["og:image:type", "og:image:width", "og:image:height"]) {
      html = removeMeta(html, "property", key);
    }
    html = setMeta(html, "name", "twitter:card", "summary_large_image");
    if (imageAlt) {
      html = setMeta(html, "property", "og:image:alt", imageAlt);
      html = setMeta(html, "name", "twitter:image:alt", imageAlt);
    }
  }

  // "<" escaped so merchant text can't close the script tag. Marked so the
  // page's useJsonLd replaces a block rather than adding a duplicate.
  for (const block of [].concat(jsonLd || [])) {
    const json = JSON.stringify(block).replace(/</g, "\\u003c");
    html = html.replace(
      "</head>",
      () =>
        `  <script type="application/ld+json" data-prerendered>${json}</script>\n</head>`,
    );
  }

  return html;
}

function breadcrumbs(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(({ name, path: itemPath }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: `${SITE_URL}${itemPath}`,
    })),
  };
}

async function main() {
  const distDir = path.resolve("dist");
  const templatePath = path.join(distDir, "index.html");

  if (!existsSync(templatePath)) {
    console.warn(
      "prerender: dist/index.html not found. Run after `vite build`.",
    );
    return;
  }

  const template = readFileSync(templatePath, "utf-8");

  // Written by the client build (build.manifest). Without it every page would
  // go back to loading its styles after first paint, so stop rather than ship that.
  const routeHeadPath = path.join(distDir, "route-head.json");
  if (!existsSync(routeHeadPath)) {
    throw new Error("prerender: dist/route-head.json not found");
  }
  const routeHead = JSON.parse(readFileSync(routeHeadPath, "utf-8"));

  let render;
  try {
    const serverEntryUrl = pathToFileURL(
      path.resolve("dist/server/entry-server.js"),
    ).href;
    const serverEntry = await import(serverEntryUrl);
    render = serverEntry.render;
  } catch (err) {
    console.error(
      "prerender: Failed to load dist/server/entry-server.js:",
      err.message,
    );
    return;
  }

  let products = [];
  let stores = [];
  let catalogLoaded = false;
  try {
    [products, stores] = await Promise.all([
      fetchAllProducts(fetchJson),
      fetchJson("/stores").then((r) => r.data || []),
    ]);
    catalogLoaded = true;
  } catch (err) {
    console.warn(
      `prerender: Could not reach API (${err.message}). Pre-rendering static routes only.`,
    );
  }

  // Slugs and ids become directory names below, so only accept plain ones.
  const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/;
  stores = stores.filter((st) => SAFE_SEGMENT.test(String(st?.tenantSlug)));
  products = products.filter((p) => SAFE_SEGMENT.test(String(p?.id)));

  const storeBySlug = new Map(stores.map((st) => [st.tenantSlug, st]));

  const dynamicRoutes = [
    ...stores.map((st) => {
      const storePath = `/store/${st.tenantSlug}`;
      const area = st.area || st.areas?.[0] || null;
      const image = st.bannerUrl || st.logoUrl || null;
      return {
        path: storePath,
        title: `${st.name} · WRHSE`,
        description: storeDescription({
          name: st.name,
          description: st.description,
          city: st.locationCity,
          country: st.locationCountry,
          areaName: area?.name,
        }),
        image: image || DEFAULT_IMAGE,
        imageAlt: st.name,
        jsonLd: [
          {
            "@context": "https://schema.org",
            "@type": "Store",
            name: st.name,
            url: `${SITE_URL}${storePath}`,
            description: st.description || undefined,
            image: image || undefined,
            logo: st.logoUrl || undefined,
            address:
              st.locationCity || st.locationCountry
                ? {
                    "@type": "PostalAddress",
                    addressLocality: st.locationCity || undefined,
                    addressCountry: st.locationCountry || undefined,
                  }
                : undefined,
            currenciesAccepted: "USDC",
          },
          breadcrumbs([
            { name: "WRHSE", path: "/" },
            ...(area ? [{ name: area.name, path: `/area/${area.slug}` }] : []),
            { name: st.name, path: storePath },
          ]),
        ],
      };
    }),
    ...products.map((p) => {
      const productPath = `/product/${p.id}`;
      const url = `${SITE_URL}${productPath}`;
      const store = storeBySlug.get(p.tenantSlug);
      const storeName = store?.name || p.vendor || null;
      const price = p.price != null ? Number(p.price) : null;
      return {
        path: productPath,
        title: `${p.title} · WRHSE`,
        description: productDescription({
          title: p.title,
          price: p.price,
          storeName,
          description: p.description,
        }),
        image: p.img || DEFAULT_IMAGE,
        imageAlt: p.title,
        ogType: "product",
        jsonLd: [
          {
            "@context": "https://schema.org",
            "@type": "Product",
            name: p.title,
            description: p.description || undefined,
            image: p.img || undefined,
            url,
            category: p.categories?.[0]?.title || undefined,
            brand: p.vendor?.trim()
              ? { "@type": "Brand", name: p.vendor.trim() }
              : undefined,
            offers: {
              "@type": "Offer",
              url,
              price: price != null ? String(price) : undefined,
              // USDC is pegged 1:1 to the US dollar.
              priceCurrency: "USD",
              availability:
                p.quantity > 0
                  ? "https://schema.org/InStock"
                  : "https://schema.org/OutOfStock",
              seller: storeName
                ? { "@type": "Organization", name: storeName }
                : undefined,
            },
          },
          breadcrumbs([
            { name: "WRHSE", path: "/" },
            ...(store
              ? [{ name: store.name, path: `/store/${store.tenantSlug}` }]
              : []),
            { name: p.title, path: productPath },
          ]),
        ],
      };
    }),
  ];

  const allRoutes = [...STATIC_ROUTES, ...dynamicRoutes];
  console.log(`prerender: Pre-rendering ${allRoutes.length} routes...`);

  let renderedCount = 0;
  for (const route of allRoutes) {
    const fullUrl = `${SITE_URL}${route.path}`;
    let appHtml = "";
    let appCss = "";

    try {
      const result = await render(fullUrl);
      if (result && result.html) {
        appHtml = result.html;
        appCss = result.css || "";
      }
    } catch (err) {
      console.warn(
        `prerender: SSR render error for ${route.path} (${err.message}), falling back to meta-only shell.`,
      );
    }

    let pageHtml = template.replace(
      '<div id="root"></div>',
      () => `<div id="root">${appHtml}</div>`,
    );

    // The page's own CSS, render-blocking, so the markup never paints bare.
    pageHtml = injectHeadTags(pageHtml, routeHeadTags(routeHead, route.path));

    // Goes in <head> (see src/lib/emotionCache.js), AFTER the route CSS: when
    // the client creates its Emotion cache it moves these tags to the end of
    // <head>, so this is the order the cascade ends up in anyway. Emitting
    // them first would restyle any equal-specificity rule at hydration.
    if (appCss) {
      pageHtml = pageHtml.replace("</head>", () => `${appCss}</head>`);
    }

    pageHtml = injectMeta(pageHtml, {
      title: route.title,
      description: route.description,
      url: fullUrl,
      image: route.image || DEFAULT_IMAGE,
      imageAlt: route.imageAlt,
      ogType: route.ogType,
      jsonLd: route.jsonLd,
    });

    const routeCleanPath =
      route.path === "/" ? "" : route.path.replace(/^\//, "");
    const targetDir = routeCleanPath
      ? path.join(distDir, routeCleanPath)
      : distDir;
    const targetFile = routeCleanPath
      ? path.join(targetDir, "index.html")
      : path.join(distDir, "index.html");

    if (routeCleanPath && !existsSync(targetDir)) {
      mkdirSync(targetDir, { recursive: true });
    }

    writeFileSync(targetFile, pageHtml, "utf-8");
    renderedCount++;
  }

  console.log(
    `prerender: Successfully generated ${renderedCount} static HTML pages.`,
  );
  if (catalogLoaded) {
    recordCatalogGeneration("prerender", {
      stores: stores.length,
      products: products.length,
      routes: renderedCount,
    });
  }
}

main().catch((err) => {
  console.error("prerender: failed:", err?.stack || err);
  process.exit(1);
});
