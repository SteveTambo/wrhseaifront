// Security headers for the storefront's SSR responses — shared between
// server.js (self-hosted Express) and worker/index.js (Cloudflare Worker,
// the actual production path behind www.wrhse.top). public/_headers carries
// the same values for the *static*, prerendered pages Cloudflare serves
// directly without ever invoking the Worker (see wrangler.jsonc's `assets`
// config) — keep the three in sync if you change this file.
//
// This is the public storefront, not the payment trust boundary:
// ivanaservertenant (the payments backend) already sets its own headers via
// helmet, per the payment-hardening assessment. Hardening here is
// lower-stakes, but a wrong CSP can still break checkout by breaking the
// wallet handoff or the merchant image-upload widget, so treat this file as
// deliberate, not a template.
//
// The CSP below was built by grepping this codebase for every external
// origin it actually loads from (Cloudinary's upload widget script, Google
// Fonts, the various backend/RPC hosts) rather than copied from a generic
// template. Anything added to this app that talks to a new third-party host
// needs a matching addition here, or it will be silently blocked — not
// gracefully degraded — in production.
export const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), geolocation=(), microphone=(), payment=(self)",
  "Content-Security-Policy": [
    "default-src 'self'",
    "img-src 'self' data: https:",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    // upload-widget.cloudinary.com: src/components/UploadWidget injects
    // this exact script tag at runtime for the merchant product-image
    // upload widget — see that component's comment. The widget's own
    // upload UI also loads from this host.
    "script-src 'self' https://upload-widget.cloudinary.com",
    "frame-src https://upload-widget.cloudinary.com",
    // Keep connect-src explicit in production. The storefront has several
    // legitimate cross-origin clients, but `https:`/`wss:` would let any
    // HTTPS/WSS origin become a browser-side connection target if an XSS or
    // compromised dependency ever tried to exfiltrate data.
    //
    // Production origins (from .env.production):
    //   api.wrhse.top                  — catalog/auth/orders + payment intent
    //   ivanaservertenant.onrender.com — intent-scoped payment operations
    //   api.devnet.solana.com          — Solana RPC (the current cluster)
    //   api.cloudinary.com              — Cloudinary upload widget API
    //   *.ingest.us.sentry.io           — browser error reporting
    //
    // Cloudinary images are img-src, not connect-src. Country detection is
    // same-origin (/api/country) and therefore needs no extra origin.
    // Localhost/devnet variants belong to development CSP only; production
    // responses use the production policy below.
    "connect-src 'self' https://api.wrhse.top https://ivanaservertenant.onrender.com https://api.devnet.solana.com https://api.cloudinary.com https://*.ingest.us.sentry.io",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
  ].join("; "),
};

/**
 * Express middleware. CSP is gated on isProd because Vite's dev server
 * needs inline/eval scripts and a websocket for HMR that this policy
 * doesn't allow for — the rest of the headers are harmless in dev too and
 * always applied.
 */
export function securityHeadersMiddleware({ isProd = true } = {}) {
  return function securityHeaders(req, res, next) {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      if (name === "Content-Security-Policy" && !isProd) continue;
      res.setHeader(name, value);
    }
    // Only meaningful (and only safe to promise) once actually served over
    // HTTPS — sending it locally over http://localhost would get the
    // browser to remember it and break the next plain-http dev visit.
    if (isProd && req.secure) {
      res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
    }
    next();
  };
}

/**
 * Applies SECURITY_HEADERS (+ HSTS) to a Fetch API Response, for
 * worker/index.js. The Worker only ever runs the production build, so
 * there's no dev-mode CSP exception to make here.
 */
export function applySecurityHeaders(response, { request } = {}) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(name, value);
  }
  const isHttps = !request || new URL(request.url).protocol === "https:";
  if (isHttps) {
    response.headers.set("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
  }
  return response;
}
