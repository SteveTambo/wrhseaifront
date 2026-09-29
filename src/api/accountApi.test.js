// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("./httpClient", () => ({ http: mocks }));

import {
  checkRewardClaimRequirements,
  claimRewards,
  fetchTeamMembers,
  fetchTeamMembersPage,
  requestTeamMemberOtp,
  addTeamMember,
} from "./accountApi";

beforeEach(() => vi.resetAllMocks());

describe("team member verification", () => {
  it("requests an OTP for the selected username", async () => {
    mocks.post.mockResolvedValue({ data: { message: "Code sent" } });

    await expect(requestTeamMemberOtp("scanner")).resolves.toEqual({
      message: "Code sent",
    });
    expect(mocks.post).toHaveBeenCalledWith("/account/team/otp", {
      username: "scanner",
    });
  });

  it("sends the OTP with the final add request", async () => {
    mocks.post.mockResolvedValue({ data: { username: "scanner" } });

    await addTeamMember("scanner", "123456");
    expect(mocks.post).toHaveBeenCalledWith("/account/team", {
      username: "scanner",
      code: "123456",
    });
  });
});

describe("reward claim requirements", () => {
  it("checks backend SOL and ATA readiness before claiming", async () => {
    const requirements = {
      walletAddress: "11111111111111111111111111111111",
      mintAddress: "hbx-mint-address",
      requiredSol: "0.00203928",
      ataExists: false,
      ataMessage: "Approve ATA creation.",
      ready: true,
    };
    mocks.post.mockResolvedValue({ data: requirements });

    await expect(
      checkRewardClaimRequirements(requirements.walletAddress),
    ).resolves.toEqual(requirements);
    expect(mocks.post).toHaveBeenCalledWith(
      "/account/rewards/check",
      { walletAddress: requirements.walletAddress },
      { timeout: 30000 },
    );
  });
});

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

  it("continues through full pages when totalCount is omitted", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      userId: `u${index}`,
    }));
    mocks.get
      .mockResolvedValueOnce({
        data: { data: firstPage },
      })
      .mockResolvedValueOnce({
        data: { data: [] },
      });

    await expect(fetchTeamMembers()).resolves.toEqual(firstPage);
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });

  it("rejects invalid pagination metadata", async () => {
    mocks.get.mockResolvedValue({
      data: { data: [{ userId: "u1" }], pageSize: 0, totalCount: 1 },
    });

    await expect(fetchTeamMembersPage()).rejects.toThrow(
      "Invalid team pagination metadata.",
    );
  });

  it("rejects invalid requested pagination values", async () => {
    await expect(fetchTeamMembersPage({ page: 0 })).rejects.toThrow(
      "Invalid team pagination metadata.",
    );
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("rejects malformed team responses", async () => {
    mocks.get.mockResolvedValue({ data: null });

    await expect(fetchTeamMembersPage()).rejects.toThrow(
      "Invalid team response.",
    );
  });

  it("stops runaway pagination at the safety limit", async () => {
    mocks.get.mockResolvedValue({
      data: { data: Array.from({ length: 100 }, () => ({ userId: "u1" })) },
    });

    await expect(fetchTeamMembers()).rejects.toThrow(
      "Team member pagination exceeded the safety limit.",
    );
    expect(mocks.get).toHaveBeenCalledTimes(1000);
  });

  it("validates the wallet and sends an idempotency key for reward claims", async () => {
    mocks.post.mockResolvedValue({ data: { claimId: "claim-1" } });

    await claimRewards("11111111111111111111111111111111", "claim-attempt-1");

    expect(mocks.post).toHaveBeenCalledWith(
      "/account/rewards/claim",
      {
        walletAddress: "11111111111111111111111111111111",
        idempotencyKey: "claim-attempt-1",
      },
      { timeout: 30000 },
    );
  });

  it("rejects an invalid wallet before making a claim request", async () => {
    await expect(
      claimRewards("not-a-wallet", "claim-attempt-2"),
    ).rejects.toThrow("Invalid wallet address.");
    expect(mocks.post).not.toHaveBeenCalled();
  });
});
