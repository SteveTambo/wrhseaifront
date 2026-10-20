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

/** @param {string} url */
export function getRouteMeta(url) {
  const pathname = new URL(url, "https://www.wrhse.top").pathname;
  const normalized = pathname.replace(/\/+$/, "") || "/";

  const meta = {
    title: "WRHSE · Global Web3 Retail Platform on Solana",
    description:
      "A global Web3 retail business platform built on Solana using our own payments layer, the IVANA engine. Merchants sell ahead, buyers pay directly, and a QR receipt is scanned to collect, deliver or admit with payments settled instantly in stablecoins through native blockchain wallet integration.",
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

  if (normalized === "/what-is-wrhse") {
    meta.title = "What is WRHSE · WRHSE";
    meta.description =
      "WRHSE is a global Web3 retail business platform built on Solana using our own payments layer, the IVANA engine. Merchants sell ahead, buyers pay directly, and a QR receipt is scanned to collect, deliver or admit with payments settled instantly in stablecoins through native blockchain wallet integration.";
    return meta;
  }

  if (normalized === "/what-is-ivana") {
    meta.title = "What is IVANA · WRHSE";
    meta.description =
      "IVANA is the non-custodial payments engine behind WRHSE checkout: Solana first, with USDC on Base and Polygon too. It prices, screens, builds and verifies every payment, and pays each party straight to its own wallet.";
    return meta;
  }

  if (normalized === "/agentic-ai-integration") {
    meta.title = "Agentic AI Integration · WRHSE";
    meta.description =
      "Connect Codex, Claude Code, GitHub Copilot, OpenCode, and other MCP-compatible agents to WRHSE. Read merchant data and public storefronts, manage listings, and control publishing permissions.";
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

  if (normalized === "/area/cinema") {
    meta.title = "Cinema · WRHSE";
    meta.description =
      "Find cinema screenings and buy movie tickets. Order snacks separately from the same cinema storefront.";
    return meta;
  }
  if (normalized === "/area/books-and-comics") {
    meta.title = "Books and Comics · WRHSE";
    meta.description =
      "Browse books, comics and graphic novels from independent bookshops on WRHSE.";
    return meta;
  }
  if (normalized === "/area/wholesale-and-supplies") {
    meta.title = "Wholesale and Supplies · WRHSE";
    meta.description =
      "Browse wholesale and supply storefronts on WRHSE. Pay in USDC (or $HBX) straight from your own Solana wallet.";
    return meta;
  }
  if (/^\/area\//.test(normalized)) {
    meta.title = "Area · WRHSE";
    meta.description = "Browse stores in this area on WRHSE.";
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
          : "EULA · WRHSE";
    meta.description = "Legal information for using WRHSE.";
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
