import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { compile } from "sass";

const profile = compile(resolve("src/pages/Profile/Profile.scss")).css;
const agents = compile(
  resolve("src/pages/Profile/MerchantAgentAccess.scss"),
).css;

const rule = (css: string, selector: string) =>
  [...css.matchAll(new RegExp(selector + String.raw`\s*\{([^}]*)\}`, "g"))]
    .map((match) => match[1])
    .join("\n");

describe("account settings text size", () => {
  it("keeps the 08 Underground headings at their original sizes", () => {
    expect(rule(profile, String.raw`\.walletTitle`)).toMatch(
      /font-size:\s*1\.35rem/,
    );
    expect(rule(agents, String.raw`\.subscriptionPanelTitle`)).toMatch(
      /font-size:\s*1\.35rem/,
    );
    expect(profile).toMatch(
      /\.profileHeroTitle\s*\{[^}]*clamp\(1\.4rem, 3vw, 1\.8rem\)/,
    );
  });

  it("is two pixels smaller than before in body copy", () => {
    expect(rule(agents, String.raw`\.merchantAgentSectionTitle`)).toMatch(
      /font-size:\s*15px/,
    );
    expect(rule(agents, String.raw`\.merchantAgentKeyName`)).toMatch(
      /font-size:\s*12px/,
    );
  });

  it("keeps field text at 16px on touch and shrinks it only for a mouse", () => {
    expect(profile).toMatch(
      /\.profilePage \.accountPanel \.MuiInputBase-input\s*\{[^}]*font-size:\s*1rem/,
    );
    expect(profile).toMatch(
      /@media \(hover: hover\) and \(pointer: fine\)\s*\{\s*\.profilePage \.accountPanel \.MuiInputBase-input\s*\{[^}]*font-size:\s*0\.875rem/,
    );
  });
});
