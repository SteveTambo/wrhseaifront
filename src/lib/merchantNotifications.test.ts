import { beforeEach, describe, expect, it } from "vitest";
import {
  getLastSeenMerchantActivity,
  getMerchantConversationReadAt,
  markMerchantActivitySeen,
  markMerchantConversationSeen,
} from "./merchantNotifications";

describe("merchant notification marks", () => {
  beforeEach(() => localStorage.clear());

  it("remembers when each conversation was last read, per account", () => {
    markMerchantConversationSeen("c-1", "u-1", 1000);
    markMerchantConversationSeen("c-2", "u-1", 2000);
    // An older read never moves the mark back.
    markMerchantConversationSeen("c-1", "u-1", 500);
    expect(getMerchantConversationReadAt("u-1")).toEqual({
      "c-1": 1000,
      "c-2": 2000,
    });
    expect(getMerchantConversationReadAt("u-2")).toEqual({});
  });

  it("treats unreadable stored data as nothing read", () => {
    localStorage.setItem("wrhse_message_reads_u-1", "[object Object]");
    expect(getMerchantConversationReadAt("u-1")).toEqual({});
  });

  it("records when a tab was last viewed", () => {
    expect(getLastSeenMerchantActivity("tickets", "u-1")).toBe(0);
    markMerchantActivitySeen("tickets", "u-1");
    expect(getLastSeenMerchantActivity("tickets", "u-1")).toBeGreaterThan(0);
  });
});
