import createCache from "@emotion/cache";

// Shared by main.tsx and entry-server.tsx. Without a cache, Emotion's SSR
// renders an inline <style> before each styled element, which the client
// doesn't, so hydration mismatches. With it, the server extracts styles into
// one <head> tag and the client (same `key`) treats them as already inserted.
export function createEmotionCache() {
  return createCache({ key: "css" });
}
