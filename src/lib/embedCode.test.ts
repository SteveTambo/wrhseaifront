import { describe, expect, it } from "vitest";
import { productEmbedCode, storeEmbedCode } from "./embedCode";

describe("merchant embed snippets", () => {
  it("creates a responsive store iframe without private share data", () => {
    const code = storeEmbedCode("https://www.wrhse.top", "shop-a");
    expect(code).toContain('src="https://www.wrhse.top/embed/store/shop-a"');
    expect(code).toContain('width="100%"');
    expect(code).toContain('loading="lazy"');
    expect(code).not.toContain("private");
  });

  it("encodes product identifiers and provides an accessible title", () => {
    const code = productEmbedCode("https://www.wrhse.top/", "product/42");
    expect(code).toContain(
      'src="https://www.wrhse.top/embed/product/product%2F42"',
    );
    expect(code).toContain('title="WRHSE product"');
    expect(code).toContain('height="560"');
  });
});
