// @ts-check
// Pages search engines should skip: [title, description] by path.
/** @type {Record<string, [string, string]>} */
const NOINDEX_PAGES = {
  "/login": ["Log in · WRHSE", "Log in to your WRHSE account."],
  "/signup": ["Sign up · WRHSE", "Create a WRHSE account."],
  "/forgot-password": [
    "Forgot Password · WRHSE",
    "Reset your WRHSE account password.",
  ],
  "/reset-password": [
    "Reset Password · WRHSE",
    "Set a new password for your WRHSE account.",
  ],
  "/messages": ["Messages · WRHSE", "Your WRHSE messages."],
  "/status": [
    "System status · WRHSE",
    "Live status of WRHSE and the IVANA payments service.",
  ],
};

/** @type {Record<string, [string, string]>} */
const AREA_META = {
  fashion: [
    "Fashion · WRHSE",
    "Shop fashion from independent brands and retailers on WRHSE. Pay in USDC from your own Solana wallet.",
  ],
  merchandise: [
    "Merchandise · WRHSE",
    "Browse merchandise from independent businesses on WRHSE and pay in USDC from your own Solana wallet.",
  ],
  accessories: [
    "Accessories · WRHSE",
    "Shop accessories from independent brands and retailers on WRHSE. Pay in USDC from your own Solana wallet.",
  ],
  beauty: [
    "Beauty · WRHSE",
    "Browse beauty products from independent stores on WRHSE. Pay in USDC from your own Solana wallet.",
  ],
  food: [
    "Food · WRHSE",
    "Find food and drinks from independent businesses on WRHSE. Pay in USDC from your own Solana wallet.",
  ],
  cinema: [
    "Cinema Tickets · WRHSE",
    "Find cinema screenings and buy movie tickets on WRHSE. Order snacks separately from the same cinema storefront.",
  ],
  events: [
    "Events · WRHSE",
    "Discover events and buy tickets from local promoters on WRHSE. Pay in USDC from your own Solana wallet.",
  ],
  "books-and-comics": [
    "Books and Comics · WRHSE",
    "Browse books, comics and graphic novels from independent bookshops on WRHSE.",
  ],
  "wholesale-and-supplies": [
    "Wholesale and Supplies · WRHSE",
    "Find wholesale goods and supplies from independent businesses on WRHSE. Pay in USDC from your own Solana wallet.",
  ],
};

/** @param {string} url */
export function getRouteMeta(url) {
  const pathname = new URL(url, "https://www.wrhse.top").pathname;
  const normalized = pathname.replace(/\/+$/, "") || "/";

  const meta = {
    title: "Independent brands and direct USDC payments · WRHSE",
    description:
      "Discover independent fashion, beauty, food and other products on WRHSE. Shop from independent stores and pay merchants directly with USDC.",
    canonical: "https://www.wrhse.top" + normalized,
    robots: "index,follow",
    noindex: false,
  };

  if (normalized === "/") {
    return meta;
  }

  if (/^\/store\/private\//.test(normalized)) {
    meta.title = "Private Store · WRHSE";
    meta.description =
      "Private storefront on WRHSE, reachable only by the share link.";
    meta.noindex = true;
    meta.robots = "noindex, nofollow";
    return meta;
  }

  if (/^\/store\//.test(normalized)) {
    meta.title = "Store · WRHSE";
    meta.description =
      "Browse this storefront on WRHSE and pay in USDC from your own Solana wallet.";
    return meta;
  }

  if (/^\/product\//.test(normalized)) {
    meta.title = "Product · WRHSE";
    meta.description =
      "Shop this product on WRHSE and pay in USDC from your own Solana wallet.";
    return meta;
  }

  if (/^\/verify\//.test(normalized) || /^\/collect\//.test(normalized)) {
    meta.title = "Ticket & Order Check · WRHSE";
    meta.description = "Verify a ticket or collect an order on WRHSE.";
    meta.noindex = true;
    meta.robots = "noindex, nofollow";
    return meta;
  }

  if (/^\/pay\/arc\//.test(normalized)) {
    meta.title = "Pay with USDC on Arc · WRHSE";
    meta.description = "Complete your USDC payment on Arc using MetaMask.";
    meta.noindex = true;
    meta.robots = "noindex, nofollow";
    return meta;
  }

  if (normalized === "/what-is-wrhse") {
    meta.title = "What is WRHSE · WRHSE";
    meta.description =
      "WRHSE is a global online marketplace and merchant platform to sell products, manage stores and orders, and accept direct USDC payments on Solana.";
    return meta;
  }

  if (normalized === "/what-is-ivana") {
    meta.title = "What is IVANA · WRHSE";
    meta.description =
      "IVANA powers non-custodial WRHSE payments. Pay merchants directly in USDC on Solana, Base and Polygon.";
    return meta;
  }

  if (normalized === "/agentic-ai-integration") {
    meta.title = "Agentic AI for Merchants · WRHSE";
    meta.description =
      "Connect Codex, Claude Code, GitHub Copilot or other MCP AI agents to manage WRHSE products, store data, orders and messages with scoped permissions.";
    return meta;
  }

  if (normalized === "/contact") {
    meta.title = "Contact · WRHSE";
    meta.description = "Get in touch with the WRHSE team.";
    return meta;
  }

  const hidden = NOINDEX_PAGES[normalized];
  if (hidden) {
    [meta.title, meta.description] = hidden;
    meta.noindex = true;
    meta.robots = "noindex, nofollow";
    return meta;
  }

  if (/^\/area\//.test(normalized)) {
    const area = AREA_META[normalized.slice("/area/".length)];
    if (area) {
      [meta.title, meta.description] = area;
      return meta;
    }
    meta.title = "Marketplace by Category · WRHSE";
    meta.description =
      "Browse independent stores and products by category on WRHSE. Pay in USDC from your own Solana wallet.";
    return meta;
  }

  if (
    normalized === "/terms" ||
    normalized === "/privacy" ||
    normalized === "/eula"
  ) {
    meta.title =
      normalized === "/terms"
        ? "Terms of Service · WRHSE"
        : normalized === "/privacy"
          ? "Privacy Policy · WRHSE"
          : "End User License Agreement · WRHSE";
    meta.description =
      normalized === "/terms"
        ? "Read the terms governing use of the WRHSE marketplace, merchant tools and services."
        : normalized === "/privacy"
          ? "Learn how WRHSE handles account, transaction and personal information."
          : "Read the license terms for WRHSE web services and mobile applications.";
    return meta;
  }

  if (normalized.startsWith("/account")) {
    meta.title = "Account · WRHSE";
    meta.description =
      "Manage your WRHSE account, payments and store settings.";
    meta.noindex = true;
    meta.robots = "noindex, nofollow";
    return meta;
  }

  meta.title = "Page not found · WRHSE";
  meta.description = "The page you requested could not be found on WRHSE.";
  meta.noindex = true;
  meta.robots = "noindex, nofollow";
  return meta;
}

/** @param {string} html @param {string} url */
export function injectRouteMetaIntoHtml(html, url) {
  const meta = getRouteMeta(url);

  let nextHtml = html;
  nextHtml = nextHtml.replace(
    /<title>.*?<\/title>/is,
    () => `<title>${meta.title}</title>`,
  );
  nextHtml = nextHtml.replace(
    /<meta\s+name="description"\s+content="[^"]*"/i,
    () => `<meta name="description" content="${meta.description}"`,
  );
  nextHtml = nextHtml.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"/i,
    () => `<link rel="canonical" href="${meta.canonical}"`,
  );
  nextHtml = nextHtml.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"/i,
    () => `<meta property="og:url" content="${meta.canonical}"`,
  );
  nextHtml = nextHtml.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"/i,
    () => `<meta property="og:title" content="${meta.title}"`,
  );
  nextHtml = nextHtml.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"/i,
    () => `<meta property="og:description" content="${meta.description}"`,
  );
  nextHtml = nextHtml.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"/i,
    () => `<meta name="twitter:title" content="${meta.title}"`,
  );
  nextHtml = nextHtml.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"/i,
    () => `<meta name="twitter:description" content="${meta.description}"`,
  );
  nextHtml = nextHtml.replace(
    /<meta\s+name="robots"\s+content="[^"]*"/i,
    () => `<meta name="robots" content="${meta.robots}"`,
  );

  if (meta.noindex) {
    if (!/<meta\s+name="robots"/i.test(nextHtml)) {
      nextHtml = nextHtml.replace(
        /<head>/i,
        () => `<head>\n  <meta name="robots" content="${meta.robots}">`,
      );
    }
  }

  return nextHtml;
}
