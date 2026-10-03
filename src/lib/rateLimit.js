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
  const buckets = new Map(
    /** @type {Array<[string, {count: number, resetAt: number}]>} */ ([]),
  );
  let nextSweep = 0;
  let earliestExpiry = Infinity;

  /** @param {number} now */
  const sweepExpired = (now) => {
    earliestExpiry = Infinity;
    for (const [key, bucket] of buckets.entries()) {
      if (now >= bucket.resetAt) buckets.delete(key);
      else earliestExpiry = Math.min(earliestExpiry, bucket.resetAt);
    }
  };

  /** @param {string} key */
  return function check(key) {
    const now = Date.now();
    if (now >= nextSweep) {
      sweepExpired(now);
      nextSweep = now + Math.min(windowMs, 1000);
    }

    let bucket = buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      // Cap memory under spoofed traffic: once full, refuse new keys until the
      // window resets. Existing keys keep working.
      if (buckets.size >= maxKeys && !buckets.has(key) && now >= earliestExpiry)
        sweepExpired(now);
      if (buckets.size >= maxKeys && !buckets.has(key)) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.ceil(windowMs / 1000),
        };
      }
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
      earliestExpiry = Math.min(earliestExpiry, bucket.resetAt);
    }

    bucket.count += 1;
    return {
      allowed: bucket.count <= max,
      remaining: Math.max(0, max - bucket.count),
      retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
    };
  };
}

/** Express middleware factory. See worker/index.js for the Worker equivalent.
 * @param {{windowMs?: number, max?: number, maxKeys?: number}} options
 * @param {(req: import("express").Request) => string} [keyFn]
 */
export function rateLimitMiddleware(
  { windowMs = 60_000, max = 300, maxKeys = 5000 } = {},
  keyFn,
) {
  const check = createRateLimiter({ windowMs, max, maxKeys });
  /** @param {import("express").Request} req @param {import("express").Response} res @param {import("express").NextFunction} next */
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
