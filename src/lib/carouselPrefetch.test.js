import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchCarouselSlides = vi.fn();
vi.mock("../api/advertisingApi", () => ({
  fetchCarouselSlides: (/** @type {unknown[]} */ ...args) =>
    fetchCarouselSlides(...args),
}));

beforeEach(() => {
  vi.resetModules();
  fetchCarouselSlides.mockReset();
});

describe("carousel prefetch", () => {
  it("sends one request that the slider takes over exactly once", async () => {
    fetchCarouselSlides.mockResolvedValue([
      { slot: 1, url: "https://x/y.jpg" },
    ]);
    const { startCarouselPrefetch, takeCarouselPrefetch } =
      await import("./carouselPrefetch");

    startCarouselPrefetch();
    startCarouselPrefetch();
    expect(fetchCarouselSlides).toHaveBeenCalledTimes(1);
    expect(fetchCarouselSlides).toHaveBeenCalledWith({ throwOnFailure: true });

    await expect(takeCarouselPrefetch()).resolves.toHaveLength(1);
    expect(takeCarouselPrefetch()).toBeNull();
  });

  it("hands over nothing when the page never asked early", async () => {
    const { takeCarouselPrefetch } = await import("./carouselPrefetch");
    expect(takeCarouselPrefetch()).toBeNull();
  });

  it("lets the slider see a failed request without an unhandled rejection", async () => {
    fetchCarouselSlides.mockRejectedValue(new Error("offline"));
    const { startCarouselPrefetch, takeCarouselPrefetch } =
      await import("./carouselPrefetch");
    startCarouselPrefetch();
    await expect(takeCarouselPrefetch()).rejects.toThrow("offline");
  });
});
