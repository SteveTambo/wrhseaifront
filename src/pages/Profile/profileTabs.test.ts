import { describe, expect, it } from "vitest";
import { profileTabFromQuery } from "./profileTabs";

describe("profileTabFromQuery", () => {
  it("opens the consumer Delivery deep link", () => {
    expect(profileTabFromQuery("delivery", "CONSUMER")).toBe("delivery");
  });

  it("redirects business and unset accounts away from Delivery", () => {
    expect(profileTabFromQuery("delivery", "BUSINESS")).toBe("account");
    expect(profileTabFromQuery("delivery", null)).toBe("account");
  });
});
