import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
}));

vi.mock("axios", () => ({
  default: {
    create: vi.fn(() => ({
      get: mocks.get,
      put: mocks.put,
      post: mocks.post,
      interceptors: { response: { use: vi.fn() } },
    })),
  },
}));
vi.mock("../lib/sessionExpiry", () => ({ attachSessionExpiry: vi.fn() }));
vi.mock("../lib/apiError", () => ({ attachApiErrorNormalizer: vi.fn() }));

import {
  createStorePublicationFeeIntent,
  fetchMyStoreProfile,
  setMyStoreProfile,
} from "./storeProfileApi";

beforeEach(() => vi.clearAllMocks());

describe("storeProfileApi response contracts", () => {
  it("accepts a missing store profile", async () => {
    mocks.get.mockResolvedValue({ data: { data: null } });
    await expect(fetchMyStoreProfile()).resolves.toBeNull();
  });

  it("only opts out of the sign-out on request", async () => {
    mocks.get.mockResolvedValue({ data: { data: null } });

    await fetchMyStoreProfile();
    expect(mocks.get).toHaveBeenLastCalledWith("/stores/me/mine", undefined);

    await fetchMyStoreProfile({ keepSession: true });
    expect(mocks.get).toHaveBeenLastCalledWith("/stores/me/mine", {
      keepSessionOnExpiry: true,
    });
  });

  it("preserves profile extension fields and sends the legacy area alias", async () => {
    mocks.put.mockResolvedValue({
      data: {
        data: { name: "Shop", tenantSlug: "shop", reviewStatus: "PENDING" },
      },
    });

    await expect(
      setMyStoreProfile({ name: "Shop", areaSlugs: ["fashion"] }),
    ).resolves.toEqual(expect.objectContaining({ reviewStatus: "PENDING" }));
    expect(mocks.put).toHaveBeenCalledWith(
      "/stores/me",
      expect.objectContaining({ areaSlugs: ["fashion"], areaSlug: "fashion" }),
    );
  });

  it("requires a publication intent id", async () => {
    mocks.post.mockResolvedValue({ data: { message: "bad response" } });
    await expect(createStorePublicationFeeIntent("key")).rejects.toThrow();
  });
});
