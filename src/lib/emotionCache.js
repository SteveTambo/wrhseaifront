import createCache from "@emotion/cache";

// Shared by the client (main.jsx) and the SSR render (entry-server.jsx).
//
// Without an explicit cache, Emotion's SSR path emits each component's
// styles as an inline <style> element rendered as a real React child,
// right before the element it styles — so the server markup for a MUI icon
// is [<style>, <svg>] while the client renders only [<svg>] (client-side
// Emotion injects into <head> as a DOM side effect instead). That extra
// node is a hydration mismatch at every styled element.
//
// With a cache, entry-server.jsx can extract those styles with
// @emotion/server and emit them as one <style> tag in <head> instead, and
// the client — sharing this same cache `key` — recognizes them as already
// inserted rather than duplicating them.
export function createEmotionCache() {
  return createCache({ key: "css" });
}
