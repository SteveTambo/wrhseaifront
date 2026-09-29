// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// In-memory rate limiter for server.js and the Cloudflare Worker. Per
// process/isolate, not distributed, and it resets on restart. It only guards
// SSR and manifest requests; the payment service has its own limits. Call
// sites use generous limits so normal browsing and crawlers aren't blocked.

/**
 * Returns a `check(key)` function, independent of request types, so it
 * works in both Express and the Worker.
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
      // Cap memory under spoofed traffic: once full, refuse new keys until the
      // window resets. Existing keys keep working.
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
