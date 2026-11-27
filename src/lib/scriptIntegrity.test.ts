// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  CLOUDINARY_UPLOAD_WIDGET_INTEGRITY,
  CLOUDINARY_UPLOAD_WIDGET_SCRIPT,
  isAuthorizedScript,
  prepareAuthorizedScript,
} from "./scriptIntegrity";

describe("script integrity", () => {
  it("requires exact origin, integrity and anonymous CORS for Cloudinary", () => {
    const script = document.createElement("script");
    script.src = CLOUDINARY_UPLOAD_WIDGET_SCRIPT;
    expect(isAuthorizedScript(script, "https://www.wrhse.top")).toBe(false);

    prepareAuthorizedScript(script, CLOUDINARY_UPLOAD_WIDGET_SCRIPT);
    expect(script.integrity).toBe(CLOUDINARY_UPLOAD_WIDGET_INTEGRITY);
    expect(script.crossOrigin).toBe("anonymous");
    expect(isAuthorizedScript(script, "https://www.wrhse.top")).toBe(true);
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
});
