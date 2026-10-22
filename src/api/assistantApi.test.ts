import { beforeEach, describe, expect, it, vi } from "vitest";

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("../makeRequest", () => ({ makeRequest: { post } }));
vi.mock("../lib/detectCountry", () => ({
  detectCountry: vi.fn(async () => "in"),
}));

import { askAssistant, askMerchantAssistant } from "./assistantApi";

describe("assistant requests", () => {
  beforeEach(() => {
    post.mockReset();
    post.mockResolvedValue({ data: { reply: "ok" } });
  });

  it("sends the buyer's country with a storefront question", async () => {
    await askAssistant("hello", []);
    expect(post).toHaveBeenCalledWith("/assistant/ask", {
      message: "hello",
      context: [],
      buyerCountry: "IN",
    });
  });

  it("sends the merchant's time zone with a merchant question", async () => {
    await askMerchantAssistant("sales today", []);
    expect(post.mock.calls[0][0]).toBe("/assistant/merchant-ask");
    expect(typeof post.mock.calls[0][1].timeZone).toBe("string");
  });
});
