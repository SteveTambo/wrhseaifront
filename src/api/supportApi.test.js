// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}));
vi.mock("../makeRequest", () => ({ makeRequest: mocks }));

import {
  endSupportChat,
  fetchSupportAvailability,
  fetchSupportMessages,
  newSupportToken,
  sendSupportMessage,
  startSupportChat,
} from "./supportApi";

beforeEach(() => vi.resetAllMocks());

describe("support chat API", () => {
  it("makes URL-safe 128-bit tokens that differ each time", () => {
    const a = newSupportToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(newSupportToken()).not.toBe(a);
  });

  it("reports availability as a boolean", async () => {
    mocks.get.mockResolvedValue({ data: { available: 1 } });
    await expect(fetchSupportAvailability()).resolves.toBe(true);
    mocks.get.mockResolvedValue({ data: {} });
    await expect(fetchSupportAvailability()).resolves.toBe(false);
  });

  it("starts a chat with the client-made token so a retry can't duplicate it", async () => {
    mocks.post.mockResolvedValue({
      data: { data: { token: "t", chat: { id: "c1" } } },
    });
    await expect(startSupportChat("hi", "t")).resolves.toEqual({
      token: "t",
      chat: { id: "c1" },
    });
    expect(mocks.post).toHaveBeenCalledWith("/support/chats", {
      message: "hi",
      token: "t",
    });
  });

  it("polls only messages after a given id, authenticated by the chat token", async () => {
    mocks.get.mockResolvedValue({ data: { data: { messages: [] } } });
    await fetchSupportMessages("c1", "tok", 7);
    expect(mocks.get).toHaveBeenCalledWith("/support/chats/c1/messages", {
      headers: { "x-support-token": "tok" },
      params: { after: 7 },
    });
    await fetchSupportMessages("c1", "tok");
    expect(mocks.get).toHaveBeenLastCalledWith("/support/chats/c1/messages", {
      headers: { "x-support-token": "tok" },
      params: undefined,
    });
  });

  it("sends a message with its client id for idempotent retries", async () => {
    mocks.post.mockResolvedValue({ data: { data: { id: 3 } } });
    await expect(
      sendSupportMessage("c1", "tok", "hello", "cid"),
    ).resolves.toEqual({ id: 3 });
    expect(mocks.post).toHaveBeenCalledWith(
      "/support/chats/c1/messages",
      { message: "hello", clientId: "cid" },
      { headers: { "x-support-token": "tok" } },
    );
  });

  it("ends a chat with the token", async () => {
    mocks.delete.mockResolvedValue({});
    await endSupportChat("c1", "tok");
    expect(mocks.delete).toHaveBeenCalledWith("/support/chats/c1", {
      headers: { "x-support-token": "tok" },
    });
  });
});
