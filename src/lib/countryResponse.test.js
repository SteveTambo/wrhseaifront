import { describe, expect, it } from "vitest";
import { countryResponse } from "../../worker/country";

describe("Worker country detection", () => {
  it("uses trusted Cloudflare metadata and disables shared caching", async () => {
    const response = countryResponse({ cf: { country: "UG" } });
    expect(await response.json()).toEqual({ country_code: "UG" });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it.each([undefined, "XX", "T1", "<script>"])(
    "returns unknown for %s",
    async (country) => {
      const response = countryResponse({ cf: { country } });
      expect(await response.json()).toEqual({ country_code: null });
    },
  );
});
