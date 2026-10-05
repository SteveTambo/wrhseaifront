// Wakes wrhseapi before the sitemap and prerender steps read the catalog.
// Render puts the API to sleep when idle, and the first request can take
// about a minute while those steps give up after 10 seconds, so a build
// right after a quiet spell published static-only SEO output (which the
// deploy gate then refused). Waits up to WAKE_LIMIT_MS for /health; never
// fails the build itself: if the API stays down, the later steps fall back
// and check-catalog-generation reports it.
import { config } from "dotenv";

config({ path: ".env.production", quiet: true });

const API_URL = process.env.VITE_API_URL || "https://api.wrhse.top/api";
const WAKE_LIMIT_MS = 120_000;
const ATTEMPT_TIMEOUT_MS = 30_000;

const healthUrl = new URL("/health", API_URL).href;
const startedAt = Date.now();
let awake = false;

for (let attempt = 1; Date.now() - startedAt < WAKE_LIMIT_MS; attempt += 1) {
  try {
    const res = await fetch(healthUrl, {
      signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
    });
    if (res.ok) {
      const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
      console.log(`wake-api: ${healthUrl} is up after ${seconds}s.`);
      awake = true;
      break;
    }
    console.log(`wake-api: attempt ${attempt} got HTTP ${res.status}.`);
  } catch (error) {
    console.log(`wake-api: attempt ${attempt} failed (${error.message}).`);
  }
  await new Promise((resolve) => setTimeout(resolve, 3_000));
}

if (!awake) {
  console.warn(
    `wake-api: ${healthUrl} did not respond within ${WAKE_LIMIT_MS / 1000}s; continuing.`,
  );
}
