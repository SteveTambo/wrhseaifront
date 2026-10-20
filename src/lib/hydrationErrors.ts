// hydrateRoot's onRecoverableError (main.tsx).
//
// The sign-in routes are lazy chunks that the server cannot render (they are
// noindex and kept out of the SSR bundle, routesConfig.tsx), so renderToString
// answers their Suspense boundary with the skeleton fallback and marks it
// client-rendered. React then reports "The server could not finish this
// Suspense boundary" on every visit to those pages, and its default handler
// (reportError) sends that to the console and to error tracking as if the page
// had broken. It is the intended path, so drop exactly that report there.
// Every other recoverable error still goes to the default handler.
const CLIENT_RENDERED_ROUTE =
  /^\/(?:login|signup|forgot-password|reset-password)\/?$/;
const SUSPENSE_NOT_FINISHED = /Suspense boundary|React error #419\b/i;

export function isExpectedClientRender(
  error: unknown,
  pathname: string,
): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    SUSPENSE_NOT_FINISHED.test(message) && CLIENT_RENDERED_ROUTE.test(pathname)
  );
}

export function onRecoverableError(error: unknown): void {
  if (isExpectedClientRender(error, window.location.pathname)) return;
  if (typeof reportError === "function") reportError(error);
  else console.error(error);
}
