// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { isAuthorizedScript } from "./scriptIntegrity";

describe("script integrity", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects the obsolete Cloudinary upload widget", () => {
    const script = document.createElement("script");
    script.src = "https://upload-widget.cloudinary.com/global/all.js";
    expect(isAuthorizedScript(script, "https://www.wrhse.top")).toBe(false);
  });

  it("allows first-party scripts and JSON-LD, but rejects arbitrary externals", () => {
    const firstParty = document.createElement("script");
    firstParty.src = "https://www.wrhse.top/assets/app.js";
    expect(isAuthorizedScript(firstParty, "https://www.wrhse.top")).toBe(true);

    const jsonLd = document.createElement("script");
    jsonLd.type = "application/ld+json";
    expect(isAuthorizedScript(jsonLd, "https://www.wrhse.top")).toBe(true);

    const external = document.createElement("script");
    external.src = "https://cdn.example.com/tracker.js";
    expect(isAuthorizedScript(external, "https://www.wrhse.top")).toBe(false);
  });

  it("allows only Vite's exact React refresh preamble in development", () => {
    const preamble = document.createElement("script");
    preamble.type = "module";
    preamble.textContent = [
      'import { injectIntoGlobalHook } from "/@react-refresh";',
      "injectIntoGlobalHook(window);",
      "window.$RefreshReg$ = () => {};",
      "window.$RefreshSig$ = () => (type) => type;",
    ].join("\n");

    vi.stubEnv("DEV", true);
    expect(isAuthorizedScript(preamble, "https://www.wrhse.top")).toBe(true);

    preamble.textContent += "\nwindow.untrusted = true;";
    expect(isAuthorizedScript(preamble, "https://www.wrhse.top")).toBe(false);

    preamble.textContent = preamble.textContent.replace(
      "\nwindow.untrusted = true;",
      "",
    );
    vi.stubEnv("DEV", false);
    expect(isAuthorizedScript(preamble, "https://www.wrhse.top")).toBe(false);
  });
});
