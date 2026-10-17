import { describe, expect, it } from "vitest";
import i18n from "./index";

describe("client translations", () => {
  it("loads bundled English resources synchronously for SSR and hydration", () => {
    expect(i18n.isInitialized).toBe(true);
    expect(i18n.language).toBe("en");
    expect(i18n.t("auth.loginTitle")).toBe("Log in");
    expect(i18n.t("auth.signupTitle")).toBe("Create your account");
  });

  it("falls back to English when a translation is requested for an unsupported locale", () => {
    expect(i18n.t("nav.shop", { lng: "sw" })).toBe("Shop");
  });
});
