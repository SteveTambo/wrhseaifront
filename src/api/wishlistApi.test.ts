import { afterEach, describe, expect, it, vi } from "vitest";
import { createWishlistProductGroup } from "./wishlistApi";

describe("wishlist product groups API", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parses the created group response and posts the group name to the mock API", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        data: { id: "group-gifts", name: "Gift ideas" },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(createWishlistProductGroup("Gift ideas")).resolves.toEqual({
      id: "group-gifts",
      name: "Gift ideas",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/mock/wishlist/groups",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Gift ideas" }),
      }),
    );
  });
});
