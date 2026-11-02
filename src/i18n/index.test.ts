import { describe, expect, it, vi } from "vitest";
import i18n, {
  preloadSavedLanguage,
  savedLanguage,
  setAppLanguage,
} from "./index";

describe("client translations", () => {
  it("loads bundled English resources synchronously for SSR and hydration", () => {
    expect(i18n.isInitialized).toBe(true);
    expect(i18n.language).toBe("en");
    expect(i18n.t("auth.loginTitle")).toBe("Log in");
    expect(i18n.t("auth.signupTitle")).toBe("Create your account");
    expect(i18n.t("cart.proceed")).toBe("Proceed to checkout");
    expect(i18n.t("checkout.payUsing")).toBe("Pay using");
    expect(i18n.t("checkout.processing.title")).toBe("Processing payment");
    expect(i18n.t("checkout.scan.recheck")).toBe("Recheck payment");
    expect(i18n.t("checkout.success.title")).toBe("Payment Successful!");
    expect(i18n.t("catalog.categories")).toBe("Categories");
    expect(i18n.t("store.explore")).toBe("Explore this store");
    expect(i18n.t("product.addToCart")).toBe("Add to cart");
    expect(i18n.t("home.featuredProducts")).toBe("Featured products");
    expect(i18n.t("home.events")).toBe("Events");
    expect(i18n.t("home.cinemaTitle")).toBe("Cinema");
  });

  it("falls back to English when a translation is requested for an unsupported locale", () => {
    expect(i18n.t("nav.shop", { lng: "it" })).toBe("Shop");
  });

  it("loads Brazilian Portuguese messages and persists the language choice", async () => {
    await setAppLanguage("pt-BR");

    expect(i18n.t("nav.shop")).toBe("Comprar");
    expect(i18n.t("checkout.success.title")).toBe(
      "Pagamento realizado com sucesso!",
    );
    expect(document.documentElement.lang).toBe("pt-BR");
    expect(localStorage.getItem("wrhse-language")).toBe("pt-BR");

    await setAppLanguage("en");
    expect(i18n.t("nav.shop")).toBe("Shop");
  });

  it("loads Swahili messages and persists the language choice", async () => {
    await setAppLanguage("sw");

    expect(i18n.t("nav.shop")).not.toBe("Shop");
    expect(document.documentElement.lang).toBe("sw");
    expect(localStorage.getItem("wrhse-language")).toBe("sw");

    await setAppLanguage("en");
    expect(i18n.t("nav.shop")).toBe("Shop");
  });

  it.each(["fr", "de"] as const)(
    "loads %s messages and persists the language choice",
    async (language) => {
      await setAppLanguage(language);

      expect(i18n.t("auth.loginTitle")).not.toBe("Log in");
      expect(i18n.getResourceBundle(language, "translation")).toHaveProperty(
        "pagesText",
      );
      expect(document.documentElement.lang).toBe(language);
      expect(localStorage.getItem("wrhse-language")).toBe(language);

      await setAppLanguage("en");
      expect(i18n.t("nav.shop")).toBe("Shop");
    },
  );

  it("reads the saved language through safe storage and never throws", () => {
    localStorage.setItem("wrhse-language", "pt-BR");
    expect(savedLanguage()).toBe("pt-BR");
    expect(() => preloadSavedLanguage()).not.toThrow();
    localStorage.setItem("wrhse-language", "sw");
    expect(savedLanguage()).toBe("sw");
    localStorage.setItem("wrhse-language", "fr");
    expect(savedLanguage()).toBe("fr");
    localStorage.setItem("wrhse-language", "de");
    expect(savedLanguage()).toBe("de");
    localStorage.setItem("wrhse-language", "en");
    expect(savedLanguage()).toBeNull();

    // Blocked storage (private mode, cookies off) must not crash the navbar.
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(savedLanguage()).toBeNull();
    return setAppLanguage("en").finally(() => vi.restoreAllMocks());
  });
});
