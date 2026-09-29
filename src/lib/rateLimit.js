// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// Minimal, in-memory rate limiter shared between the self-hosted Express
// server (server.js) and the Cloudflare Worker (worker/index.js, the
// actual production path).
//
// This is a best-effort per-process/per-isolate limiter, not a distributed
// one. Per the payment-hardening assessment, the actual payment trust
// boundary (ivanaservertenant) already has its own global + route-specific
// limiter in front of the money-moving endpoints — this one only exists to
// stop a single Node process or Worker isolate from being pinned by an
// SSR-render or store-manifest flood, and it resets whenever the process
// restarts or the isolate recycles. wrangler.jsonc has no KV or Durable
// Object binding today; if cross-isolate/distributed limiting is ever
// needed, that's where it would plug in, in front of this.
//
// Deliberately generous limits at the call sites: this gates normal shopper
// browsing and SEO/crawler traffic alongside abuse, so a low ceiling breaks
// legitimate use rather than just stopping attacks.

/**
 * Pure, framework-agnostic limiter. Returns a `check(key)` function rather
 * than owning any request/response shape, so the same logic works for
 * Express's (req, res) and the Worker's Fetch API Request.
 */
export function createRateLimiter({
  windowMs = 60_000,
  max = 300,
  maxKeys = 5000,
} = {}) {
  const buckets = new Map();

  const sweepExpired = (now) => {
    for (const [key, bucket] of buckets.entries()) {
      if (now >= bucket.resetAt) buckets.delete(key);
    }
  };

  return function check(key) {
    const now = Date.now();
    sweepExpired(now);

    let bucket = buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      // Cheap unbounded-growth guard: an in-memory Map keyed by IP could
      // otherwise grow forever under distributed/spoofed traffic. Rather
      // than a real LRU, just decline brand-new keys once we're clearly
      // past normal traffic levels — existing keys keep working, new
      // callers get the conservative (denied) answer until the window
      // rolls over and the map empties out again.
      if (buckets.size >= maxKeys && !buckets.has(key)) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.ceil(windowMs / 1000),
        };
      }
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    return {
      allowed: bucket.count <= max,
      remaining: Math.max(0, max - bucket.count),
      retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
    };
  };
}

/** Express middleware factory. See worker/index.js for the Cloudflare
 * Worker equivalent, which calls createRateLimiter's check() directly. */
export function rateLimitMiddleware(
  { windowMs = 60_000, max = 300, maxKeys = 5000 } = {},
  keyFn,
) {
  const check = createRateLimiter({ windowMs, max, maxKeys });
  return function rateLimit(req, res, next) {
    const key = keyFn
      ? keyFn(req)
      : req.ip || req.socket?.remoteAddress || "unknown";
    const result = check(key);
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(result.remaining));
    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfterSeconds));
      return res.status(429).type("text/plain").send("Too Many Requests");
    }
    next();
  };
}
