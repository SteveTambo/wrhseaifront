// Runs after `vite build`: prerenders static and public routes with
// server-rendered markup, meta tags and JSON-LD.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { config } from "dotenv";
import { recordCatalogGeneration } from "./catalog-generation-status.mjs";

// Set before importing entry-server.js. Emotion isn't bundled into the SSR
// build and reads NODE_ENV at runtime; unset, it adds debug labels to class
// names, which then differ from the client's and break hydration on every
// page.
process.env.NODE_ENV = "production";

config({ path: ".env.production" });

const API_URL = process.env.VITE_API_URL || "https://api.wrhse.top/api";
const SITE_URL = "https://www.wrhse.top";
const DEFAULT_IMAGE = "https://www.wrhse.top/og/wrhse-og.png";

const STATIC_ROUTES = [
  {
    path: "/",
    title: "WRHSE — Web3 Pop-Up Marketplace",
    description:
      "WRHSE is a Web3 pop-up marketplace on Solana. Anyone can open a pop-up store — fashion houses, brands, tailors, artists, creatives, event companies — and buyers pay in USDC from their own wallet.",
  },
  {
    path: "/what-is-wrhse",
    title: "What is WRHSE · WRHSE",
    description:
      "WRHSE is a Web3 marketplace for local fashion houses, tailors, artists and event companies. Buy direct from the people behind it, paid in USDC from your own Solana wallet.",
  },
  {
    path: "/what-is-ivana",
    title: "What is IVANA · WRHSE",
    description:
      "IVANA is the non-custodial Solana payments engine behind WRHSE checkout. It prices, screens, builds and verifies every payment, and pays each party straight to its own wallet.",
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
    title: "Beauty ? WRHSE",
    description:
      "Browse Beauty storefronts on WRHSE ? pay in USDC (or $HBX) straight from your own Solana wallet.",
  },
  {
    path: "/area/food",
    title: "Food ? WRHSE",
    description:
      "Browse Food storefronts on WRHSE ? pay in USDC (or $HBX) straight from your own Solana wallet.",
  },
  {
    path: "/area/events",
    title: "Events · WRHSE",
    description:
      "Browse Events storefronts on WRHSE — pay in USDC (or $HBX) straight from your own Solana wallet.",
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

function injectMeta(template, { title, description, url, image, jsonLd }) {
  let html = template;

  if (title) {
    html = html.replace(
      /<title>[\s\S]*?<\/title>/i,
      `<title>${escapeHtml(title)}</title>`,
    );
    html = html.replace(
      /<meta property="og:title" content="[^"]*"/i,
      `<meta property="og:title" content="${escapeHtml(title)}"`,
    );
    html = html.replace(
      /<meta name="twitter:title" content="[^"]*"/i,
      `<meta name="twitter:title" content="${escapeHtml(title)}"`,
    );
  }

  if (description) {
    html = html.replace(
      /<meta\s+name="description"\s+content="[^"]*"/i,
      `<meta name="description" content="${escapeHtml(description)}"`,
    );
    html = html.replace(
      /<meta property="og:description" content="[^"]*"/i,
      `<meta property="og:description" content="${escapeHtml(description)}"`,
    );
    html = html.replace(
      /<meta name="twitter:description" content="[^"]*"/i,
      `<meta name="twitter:description" content="${escapeHtml(description)}"`,
    );
  }

  if (url) {
    html = html.replace(
      /<link rel="canonical" href="[^"]*"/i,
      `<link rel="canonical" href="${escapeHtml(url)}"`,
    );
    html = html.replace(
      /<meta property="og:url" content="[^"]*"/i,
      `<meta property="og:url" content="${escapeHtml(url)}"`,
    );
  }

  if (image) {
    html = html.replace(
      /<meta property="og:image" content="[^"]*"/i,
      `<meta property="og:image" content="${escapeHtml(image)}"`,
    );
    html = html.replace(
      /<meta property="og:image:secure_url" content="[^"]*"/i,
      `<meta property="og:image:secure_url" content="${escapeHtml(image)}"`,
    );
    html = html.replace(
      /<meta name="twitter:image" content="[^"]*"/i,
      `<meta name="twitter:image" content="${escapeHtml(image)}"`,
    );
  }

  if (jsonLd) {
    const jsonLdTag = `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`;
    html = html.replace("</head>", `  ${jsonLdTag}\n</head>`);
  }

  return html;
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
      fetchJson("/products?pageSize=5000").then((r) => r.data || []),
      fetchJson("/stores").then((r) => r.data || []),
    ]);
    catalogLoaded = true;
  } catch (err) {
    console.warn(
      `prerender: Could not reach API (${err.message}). Pre-rendering static routes only.`,
    );
  }

  const dynamicRoutes = [
    ...stores.map((s) => ({
      path: `/store/${s.tenantSlug}`,
      title: `${s.name} · WRHSE`,
      description:
        s.description ||
        `Shop ${s.name} on WRHSE — pay in USDC from your own Solana wallet.`,
      image: s.bannerUrl || s.logoUrl || DEFAULT_IMAGE,
    })),
    ...products.map((p) => ({
      path: `/product/${p.id}`,
      title: `${p.title} · WRHSE`,
      description: p.description || `Buy ${p.title} on WRHSE.`,
      image: p.img || DEFAULT_IMAGE,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Product",
        name: p.title,
        description: p.description || undefined,
        image: p.img || undefined,
        offers: {
          "@type": "Offer",
          price: p.price != null ? String(p.price) : undefined,
          priceCurrency: "USD",
          availability:
            p.quantity > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
        },
      },
    })),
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
      `<div id="root">${appHtml}</div>`,
    );

    // Goes in <head> (see src/lib/emotionCache.js).
    if (appCss) {
      pageHtml = pageHtml.replace("</head>", `${appCss}</head>`);
    }

    pageHtml = injectMeta(pageHtml, {
      title: route.title,
      description: route.description,
      url: fullUrl,
      image: route.image || DEFAULT_IMAGE,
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

main();
