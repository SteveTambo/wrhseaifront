// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// Cloudflare supplies geolocation; never trust a browser-supplied country header.
export function countryResponse(request) {
  const country = request.cf?.country;
  const valid =
    typeof country === "string" &&
    /^[A-Z]{2}$/.test(country) &&
    country !== "XX";
  return Response.json(
    { country_code: valid ? country : null },
    {
      headers: {
        "Cache-Control": "private, no-store",
        "Access-Control-Allow-Origin": "*",
      },
    },
  );
}
