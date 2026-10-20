import { vi } from "vitest";

// React 18.2 warns about the `fetchPriority` prop (supported from 18.3) in
// development only; it is not a hydration problem and production is silent.
const KNOWN_DEV_NOISE = [/does not recognize the .* prop.*fetchPriority/s];

// Records console.error calls made while hydrating, minus known dev-only noise.
export function watchHydrationErrors() {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  return {
    messages: () =>
      spy.mock.calls
        .map((call) => call.map(String).join(" "))
        .filter((message) => !KNOWN_DEV_NOISE.some((p) => p.test(message))),
    restore: () => spy.mockRestore(),
  };
}
