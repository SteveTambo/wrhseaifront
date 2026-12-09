// @ts-check
// Security headers for SSR responses, used by server.js and the Cloudflare
// Worker. public/_headers has the same values for prerendered pages served
// without the Worker; keep all three in sync.
//
// The CSP lists every external origin the app loads from. A new third-party
// host needs adding here or it will be blocked in production. A wrong CSP
// can break the wallet hand-off or the image upload widget.
export const SECURITY_HEADERS = /** @type {Record<string, string>} */ ({
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(self), geolocation=(), microphone=(), payment=(self)",
  "Content-Security-Policy": [
    "default-src 'self'",
    "img-src 'self' data: blob: https:",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    // upload-widget.cloudinary.com: the upload widget script (UploadWidget).
    "script-src 'self' https://upload-widget.cloudinary.com https://static.cloudflareinsights.com",
    "frame-src https://upload-widget.cloudinary.com https://verify.walletconnect.org",
    // API, payments, Alchemy RPC, WalletConnect relay, Cloudinary, Sentry,
    // country lookup and Cloudflare analytics. res.cloudinary.com is for the
    // service worker's image cache, since worker fetches fall under connect-src.
    "connect-src 'self' https://api.wrhse.top https://ivanaservertenant.onrender.com https://*.g.alchemy.com https://solana-mainnet.g.alchemy.com wss://solana-mainnet.g.alchemy.com https://solana-mainnet.streaming.alchemy.com wss://solana-mainnet.streaming.alchemy.com https://solana-devnet.g.alchemy.com wss://solana-devnet.g.alchemy.com https://solana-devnet.streaming.alchemy.com wss://solana-devnet.streaming.alchemy.com wss://relay.walletconnect.org https://api.cloudinary.com https://res.cloudinary.com https://*.sentry.io https://cloudflareinsights.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
  ].join("; "),
});

/**
 * Express middleware. CSP only in production, because Vite's dev server
 * needs inline scripts and an HMR websocket.
 * @param {{ isProd?: boolean, allowLighthouseMockApi?: boolean }} [options]
 * @returns {import("express").RequestHandler}
 */
export function securityHeadersMiddleware({
  isProd = true,
  allowLighthouseMockApi = false,
} = {}) {
  return function securityHeaders(req, res, next) {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      if (name === "Content-Security-Policy" && !isProd) continue;
      const headerValue =
        name === "Content-Security-Policy" && allowLighthouseMockApi
          ? value.replace("connect-src ", "connect-src http://127.0.0.1:4175 ")
          : value;
      res.setHeader(name, headerValue);
    }
    // HSTS only over real HTTPS; sending it on localhost would break http dev.
    if (isProd && req.secure) {
      res.setHeader(
        "Strict-Transport-Security",
        "max-age=15552000; includeSubDomains",
      );
    }
    next();
  };
}

/**
 * Applies SECURITY_HEADERS and HSTS to a Response in the Worker, which only
 * runs production builds.
 * @param {Response} response
 * @param {{ request?: Request, frameAncestors?: string[] }} [options]
 * @returns {Response}
 */
export function applySecurityHeaders(
  response,
  { request, frameAncestors } = {},
) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(name, value);
  }
  if (frameAncestors?.length) {
    const origins = frameAncestors.map((origin) => {
      const url = new URL(origin);
      if (url.protocol !== "https:" || url.origin !== origin) {
        throw new TypeError("Invalid embed frame ancestor origin.");
      }
      return url.origin;
    });
    const directives = SECURITY_HEADERS["Content-Security-Policy"]
      .split(";")
      .map((directive) => directive.trim());
    const frameDirective = directives.findIndex((directive) =>
      directive.startsWith("frame-ancestors "),
    );
    if (frameDirective < 0) {
      throw new Error("The shared CSP must define frame-ancestors.");
    }
    directives[frameDirective] = `frame-ancestors ${origins.join(" ")}`;
    response.headers.set("Content-Security-Policy", directives.join("; "));
    response.headers.delete("X-Frame-Options");
  }
  const isHttps = !request || new URL(request.url).protocol === "https:";
  if (isHttps) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=15552000; includeSubDomains",
    );
  }
  return response;
}
