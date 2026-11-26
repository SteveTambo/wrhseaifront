import { describe, expect, it, vi } from "vitest";
import {
  disconnectWalletConnectSession,
  ignoreStaleWalletConnectRejections,
  isStaleWalletConnectError,
} from "./walletConnectErrors";

describe("stale WalletConnect errors", () => {
  it("recognizes Sign Client session and proposal misses", () => {
    expect(
      isStaleWalletConnectError(
        new Error(
          "No matching key. session topic doesn't exist: 5b1362ce363aad8c41a6fd92082f35926373b819e8dc0c331b4e5a730032b355",
        ),
      ),
    ).toBe(true);
    expect(
      isStaleWalletConnectError("No matching key. proposal: 1795705559525627"),
    ).toBe(true);
    expect(
      isStaleWalletConnectError("Pending session not found for topic 5b1362ce"),
    ).toBe(true);
    expect(isStaleWalletConnectError(new Error("Pairing failed"))).toBe(false);
  });

  it("swallows a disconnect that already lost the session", async () => {
    await expect(
      disconnectWalletConnectSession({
        disconnect: async () => {
          throw new Error("No matching key. session topic doesn't exist: abc");
        },
      }),
    ).resolves.toBeUndefined();
  });

  it("prevents unhandled rejections for stale session events", () => {
    delete (
      window as Window & { wrhseIgnoreStaleWalletConnectRejections?: true }
    ).wrhseIgnoreStaleWalletConnectRejections;
    const add = vi.spyOn(window, "addEventListener");
    ignoreStaleWalletConnectRejections();
    ignoreStaleWalletConnectRejections();
    const listener = add.mock.calls.find(
      ([type]) => type === "unhandledrejection",
    )?.[1] as ((event: PromiseRejectionEvent) => void) | undefined;
    const event = {
      reason: new Error("No matching key. session topic doesn't exist: abc"),
      preventDefault: vi.fn(),
    } as unknown as PromiseRejectionEvent;

    listener?.(event);
    expect(
      add.mock.calls.filter(([type]) => type === "unhandledrejection"),
    ).toHaveLength(1);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    add.mockRestore();
  });
});
