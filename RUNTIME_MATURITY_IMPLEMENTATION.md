# Runtime maturity implementation

Implemented in this pass:

- Central React Query production policy: 60s stale window, 10m cache GC, one read retry, no automatic focus refetch, reconnect refetch enabled, mutation retries disabled.
- Capacitor lifecycle bridge: native connectivity updates React Query online state; background/foreground updates focus state; stale active queries refresh on resume.
- Orders migrated from manual effect/state fetching to React Query.
- Order requests accept AbortSignal, so superseded/unmounted order queries can be cancelled by React Query/Axios.
- Order pagination/filter/search keeps prior data visible while the next result loads, avoiding loading flashes.
- Order mutations/scans invalidate merchant order data instead of calling an ad-hoc loader.
- Merchant workspace route chunks prefetch on hover, keyboard focus, or touch intent while remaining lazy on cold start.
- Existing on-demand delivery-location JSON, jsPDF/html2canvas, and jsQR loading retained; those optimizations were already present in this source version.

Verification note: source-level syntax checks passed for newly added plain JS modules. Full npm verification requires a complete dependency install; the provided archive excludes node_modules and npm installation in the execution environment timed out before Vite/dev dependencies completed.
