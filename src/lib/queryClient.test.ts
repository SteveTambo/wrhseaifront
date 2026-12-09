import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { queryClient, configureQueryRuntime } from "./queryClient";

const native = vi.hoisted(() => ({ value: false }));
const plugins = vi.hoisted(() => ({
  networkStatus: vi.fn(),
  networkAddListener: vi.fn(),
  appAddListener: vi.fn(),
  networkListener: undefined as
    ((status: { connected: boolean }) => void) | undefined,
  appListener: undefined as
    ((state: { isActive: boolean }) => void) | undefined,
}));

vi.mock("./native", () => ({ isNative: () => native.value }));
vi.mock("@capacitor/network", () => ({
  Network: {
    getStatus: plugins.networkStatus,
    addListener: plugins.networkAddListener,
  },
}));
vi.mock("@capacitor/app", () => ({
  App: { addListener: plugins.appAddListener },
}));

const queries = queryClient.getDefaultOptions().queries ?? {};
const retry = queries.retry as (count: number, error: unknown) => boolean;

beforeEach(() => {
  native.value = false;
  plugins.networkStatus.mockReset().mockResolvedValue({ connected: false });
  plugins.networkAddListener
    .mockReset()
    .mockImplementation(
      (_event: string, listener: (status: { connected: boolean }) => void) => {
        plugins.networkListener = listener;
        return Promise.resolve({ remove() {} });
      },
    );
  plugins.appAddListener
    .mockReset()
    .mockImplementation(
      (_event: string, listener: (state: { isActive: boolean }) => void) => {
        plugins.appListener = listener;
        return Promise.resolve({ remove() {} });
      },
    );
  plugins.networkListener = undefined;
  plugins.appListener = undefined;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("query defaults", () => {
  it("retries a plain failure once", () => {
    expect(retry(0, new Error("boom"))).toBe(true);
    expect(retry(1, new Error("boom"))).toBe(false);
  });

  it("does not retry a request httpRetry already retried or waited out", () => {
    expect(retry(0, { config: { _retryCount: 2 } })).toBe(false);
    expect(retry(0, { config: { _waking: true } })).toBe(false);
  });

  it("runs queries while offline so a page can show its retry state", () => {
    expect(queries.networkMode).toBe("always");
  });
});

describe("native query runtime", () => {
  it("does not install native listeners in a browser", () => {
    configureQueryRuntime();

    expect(plugins.networkStatus).not.toHaveBeenCalled();
    expect(plugins.networkAddListener).not.toHaveBeenCalled();
    expect(plugins.appAddListener).not.toHaveBeenCalled();
  });

  it("syncs native app and network events once", async () => {
    native.value = true;
    const setOnline = vi
      .spyOn(onlineManager, "setOnline")
      .mockImplementation(() => {});
    const setFocused = vi
      .spyOn(focusManager, "setFocused")
      .mockImplementation(() => {});
    const refetchQueries = vi
      .spyOn(queryClient, "refetchQueries")
      .mockResolvedValue(undefined);

    configureQueryRuntime();
    await vi.waitFor(() => expect(setOnline).toHaveBeenCalledWith(false));

    expect(plugins.networkAddListener).toHaveBeenCalledOnce();
    expect(plugins.appAddListener).toHaveBeenCalledOnce();
    plugins.networkListener?.({ connected: true });
    expect(setOnline).toHaveBeenLastCalledWith(true);

    plugins.appListener?.({ isActive: false });
    expect(setFocused).toHaveBeenLastCalledWith(false);
    plugins.appListener?.({ isActive: true });
    expect(setFocused).toHaveBeenLastCalledWith(true);
    expect(refetchQueries).toHaveBeenCalledWith({
      type: "active",
      stale: true,
    });

    configureQueryRuntime();
    expect(plugins.networkStatus).toHaveBeenCalledOnce();
    expect(plugins.networkAddListener).toHaveBeenCalledOnce();
    expect(plugins.appAddListener).toHaveBeenCalledOnce();
  });
});
