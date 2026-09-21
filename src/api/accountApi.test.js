import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("axios", () => ({ default: { create: () => mocks } }));
vi.mock("../lib/sessionExpiry", () => ({ attachSessionExpiry: vi.fn() }));
vi.mock("../lib/apiError", () => ({ attachApiErrorNormalizer: vi.fn() }));

import { fetchTeamMembers, fetchTeamMembersPage } from "./accountApi";

beforeEach(() => vi.resetAllMocks());

describe("complete team list for product sharing", () => {
  it.each([20, 100])(
    "loads every member when the server page size is %i",
    async (pageSize) => {
      const team = Array.from({ length: pageSize * 2 + 1 }, (_, index) => ({
        id: `membership-${index}`,
        userId: `user-${index}`,
        username: `Teammate ${index}`,
      }));
      mocks.get.mockImplementation(async (_url, { params }) => ({
        data: {
          data: team.slice(
            (params.page - 1) * pageSize,
            params.page * pageSize,
          ),
          page: params.page,
          pageSize,
          totalCount: team.length,
        },
      }));

      await expect(fetchTeamMembers()).resolves.toEqual(team);
      expect(mocks.get).toHaveBeenCalledTimes(3);
      expect(mocks.get).toHaveBeenLastCalledWith("/account/team", {
        params: { page: 3, pageSize: 100, productId: undefined },
      });
    },
  );

  it("stops on an empty page if the team shrinks during loading", async () => {
    mocks.get
      .mockResolvedValueOnce({
        data: { data: [{ userId: "u1" }], pageSize: 1, totalCount: 3 },
      })
      .mockResolvedValueOnce({
        data: { data: [], pageSize: 1, totalCount: 3 },
      });
    await expect(fetchTeamMembers()).resolves.toEqual([{ userId: "u1" }]);
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });

  it.each([
    [[{ userId: "u1" }]],
    [{ data: [{ userId: "u1" }] }],
    [{ members: [{ userId: "u1" }] }],
    [{ teamMembers: [{ userId: "u1" }] }],
  ])("accepts legacy unpaginated responses: %j", async (payload) => {
    mocks.get.mockResolvedValue({ data: payload });
    await expect(fetchTeamMembers()).resolves.toEqual([{ userId: "u1" }]);
    expect(mocks.get).toHaveBeenCalledTimes(1);
  });

  it("rejects a later-page failure instead of returning an incomplete team", async () => {
    mocks.get
      .mockResolvedValueOnce({
        data: { data: [{ userId: "u1" }], pageSize: 1, totalCount: 2 },
      })
      .mockRejectedValueOnce(new Error("Team unavailable"));
    await expect(fetchTeamMembers()).rejects.toThrow("Team unavailable");
  });

  it("keeps explicit paginated requests limited to the requested page", async () => {
    mocks.get.mockResolvedValue({
      data: { data: [], page: 2, pageSize: 20, totalCount: 60 },
    });
    await fetchTeamMembersPage({ page: 2, productId: 7 });
    expect(mocks.get).toHaveBeenCalledTimes(1);
    expect(mocks.get).toHaveBeenCalledWith("/account/team", {
      params: { page: 2, pageSize: 20, productId: 7 },
    });
  });
});
