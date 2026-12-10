// Account CRUD, team removal and the team-page validation that
// accountApi.test.js doesn't reach.
import { beforeEach, describe, expect, it, vi } from "vitest";

const http = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}));
vi.mock("./httpClient", () => ({ http }));

import {
  addTeamMember,
  changePassword,
  deleteAccount,
  fetchAccount,
  fetchConsumerDeliveryDetails,
  fetchTeamMembers,
  fetchTeamMembersPage,
  fetchTeamWorkspaces,
  removeTeamMember,
  saveConsumerDeliveryDetails,
  updateAccount,
} from "./accountApi";

beforeEach(() => vi.resetAllMocks());

describe("account endpoints", () => {
  it("unwraps the team workspaces and forwards the abort signal", async () => {
    const workspaces = [
      { tenantSlug: "shop", name: "Shop", isOwner: true, products: [] },
    ];
    http.get.mockResolvedValue({ data: { data: workspaces } });
    const { signal } = new AbortController();

    await expect(fetchTeamWorkspaces({ signal })).resolves.toBe(workspaces);
    expect(http.get).toHaveBeenCalledWith("/account/team/workspaces", {
      signal,
    });
  });

  it("fetches the account, sending a config only with a signal", async () => {
    const account = { id: 1, username: "ann" };
    http.get.mockResolvedValue({ data: account });

    await expect(fetchAccount()).resolves.toBe(account);
    expect(http.get).toHaveBeenLastCalledWith("/account/me", undefined);

    const { signal } = new AbortController();
    await fetchAccount({ signal });
    expect(http.get).toHaveBeenLastCalledWith("/account/me", { signal });
  });

  it("fetches and saves the consumer delivery profile", async () => {
    const details = {
      name: "Buyer",
      email: "buyer@example.com",
      phone: "555-0101",
      address: "1 Market Road",
      city: "Nairobi",
      province: "NBI",
      country: "KE",
      autofillCheckouts: true,
    } as const;
    http.get.mockResolvedValue({ data: { data: details } });
    const { signal } = new AbortController();
    await expect(fetchConsumerDeliveryDetails({ signal })).resolves.toEqual(
      details,
    );
    expect(http.get).toHaveBeenLastCalledWith("/account/me/delivery-details", {
      signal,
    });

    http.put.mockResolvedValue({ data: { data: details } });
    await expect(saveConsumerDeliveryDetails(details)).resolves.toEqual(
      details,
    );
    expect(http.put).toHaveBeenCalledWith(
      "/account/me/delivery-details",
      details,
    );
  });

  it("updates only the username", async () => {
    http.put.mockResolvedValue({ data: { id: 1, username: "bea" } });
    await expect(updateAccount({ username: "bea" })).resolves.toEqual({
      id: 1,
      username: "bea",
    });
    expect(http.put).toHaveBeenCalledWith("/account/me", { username: "bea" });
  });

  it("changes the password with the current one", async () => {
    http.post.mockResolvedValue({ data: { message: "Changed" } });
    await expect(
      changePassword({ currentPassword: "old", password: "new" }),
    ).resolves.toEqual({ message: "Changed" });
    expect(http.post).toHaveBeenCalledWith("/account/change-password", {
      currentPassword: "old",
      password: "new",
    });
  });

  it("sends the password in the delete body", async () => {
    http.delete.mockResolvedValue({ data: { message: "Deleted" } });
    await expect(deleteAccount({ password: "pw" })).resolves.toEqual({
      message: "Deleted",
    });
    expect(http.delete).toHaveBeenCalledWith("/account/me", {
      data: { password: "pw" },
    });
  });

  it("removes a team member by id", async () => {
    http.delete.mockResolvedValue({ data: { message: "Removed" } });
    await expect(removeTeamMember(42)).resolves.toEqual({
      message: "Removed",
    });
    expect(http.delete).toHaveBeenCalledWith("/account/team/42");
  });

  it("unwraps an enveloped team member", async () => {
    const member = { id: "m1", username: "scanner" };
    http.post.mockResolvedValue({ data: { data: member } });
    await expect(addTeamMember("scanner", "123456")).resolves.toBe(member);
  });
});

describe("fetchTeamMembersPage", () => {
  const member = { id: "m1", userId: "u1", username: "a" };

  it.each([
    ["a bare array", [member]],
    ["data", { data: [member] }],
    ["members", { members: [member] }],
    ["teamMembers", { teamMembers: [member] }],
  ])("reads members from %s", async (_label, payload) => {
    http.get.mockResolvedValue({ data: payload });
    const result = await fetchTeamMembersPage();
    expect(result.members).toEqual([member]);
    expect(result).toMatchObject({
      page: 1,
      pageSize: 20,
      hasPaginationMetadata: false,
    });
  });

  it("returns no members for an unrecognised object", async () => {
    http.get.mockResolvedValue({ data: { other: [] } });
    await expect(fetchTeamMembersPage()).resolves.toMatchObject({
      members: [],
    });
  });

  it("drops an empty product filter and keeps a real one", async () => {
    http.get.mockResolvedValue({ data: [] });
    await fetchTeamMembersPage({ page: 2, pageSize: 5, productId: "" });
    expect(http.get).toHaveBeenLastCalledWith("/account/team", {
      params: { page: 2, pageSize: 5, productId: undefined },
    });
    await fetchTeamMembersPage({ productId: 7 });
    expect(http.get).toHaveBeenLastCalledWith("/account/team", {
      params: { page: 1, pageSize: 20, productId: 7 },
    });
  });

  it.each([
    [{ page: 0 }],
    [{ page: 1.5 }],
    [{ pageSize: 0 }],
    [{ pageSize: 2.5 }],
  ])("rejects bad request pagination %j before calling", async (args) => {
    await expect(fetchTeamMembersPage(args)).rejects.toThrow(
      "Invalid team pagination metadata.",
    );
    expect(http.get).not.toHaveBeenCalled();
  });

  it.each([[null], ["text"], [0]])(
    "rejects a non-object response %j",
    async (payload) => {
      http.get.mockResolvedValue({ data: payload });
      await expect(fetchTeamMembersPage()).rejects.toThrow(
        "Invalid team response.",
      );
    },
  );

  it.each([
    [{ data: [], page: 0 }],
    [{ data: [], page: "2" }],
    [{ data: [], pageSize: 0 }],
    [{ data: [], pageSize: 1.5 }],
    [{ data: [], totalCount: -1 }],
    [{ data: [], totalCount: 2.5 }],
  ])("rejects bad response pagination %j", async (payload) => {
    http.get.mockResolvedValue({ data: payload });
    await expect(fetchTeamMembersPage()).rejects.toThrow(
      "Invalid team pagination metadata.",
    );
  });

  it("prefers the server's pagination when given", async () => {
    http.get.mockResolvedValue({
      data: { data: [member], page: 3, pageSize: 10, totalCount: 21 },
    });
    await expect(fetchTeamMembersPage({ page: 3 })).resolves.toEqual({
      members: [member],
      page: 3,
      pageSize: 10,
      totalCount: 21,
      hasPaginationMetadata: true,
    });
  });
});

describe("fetchTeamMembers", () => {
  it("stops on an empty page after a full one", async () => {
    const full = Array.from({ length: 100 }, (_, i) => ({ id: String(i) }));
    http.get
      .mockResolvedValueOnce({ data: { data: full, page: 1 } })
      .mockResolvedValueOnce({ data: { data: [], page: 2 } });
    await expect(fetchTeamMembers()).resolves.toEqual(full);
    expect(http.get).toHaveBeenCalledTimes(2);
  });

  it("gives up past the page safety limit", async () => {
    // A server that always claims a full page with more to come.
    http.get.mockImplementation(async () => ({
      data: Array.from({ length: 100 }, (_, i) => ({ id: String(i) })),
    }));
    await expect(fetchTeamMembers()).rejects.toThrow(
      "Team member pagination exceeded the safety limit.",
    );
    expect(http.get).toHaveBeenCalledTimes(1000);
  });
});
