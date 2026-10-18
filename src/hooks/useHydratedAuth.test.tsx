import React from "react";
import { act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: null as { username: string } | null,
  bootstrapped: true,
  listeners: new Set<() => void>(),
}));

vi.mock("react-redux", () => ({
  useSelector: (
    selector: (state: { auth: { user: typeof mocks.user } }) => unknown,
  ) => selector({ auth: { user: mocks.user } }),
}));
vi.mock("../redux/store", () => ({
  persistor: {
    getState: () => ({ bootstrapped: mocks.bootstrapped }),
    subscribe: (listener: () => void) => {
      mocks.listeners.add(listener);
      return () => mocks.listeners.delete(listener);
    },
  },
}));

import useHydratedAuth from "./useHydratedAuth";

function AuthMarkup() {
  const { user } = useHydratedAuth();
  return <div>{user ? `Welcome ${user.username}` : "Sign in"}</div>;
}

describe("useHydratedAuth", () => {
  it("keeps the server's signed-out markup through hydration before restoring the user", async () => {
    const container = document.createElement("div");
    mocks.user = null;
    container.innerHTML = renderToString(<AuthMarkup />);
    document.body.appendChild(container);

    const originalMarkup = container.firstElementChild;
    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      mocks.user = { username: "bryvvn" };
      mocks.bootstrapped = true;
      await act(async () => {
        root = hydrateRoot(container, <AuthMarkup />, { onRecoverableError });
      });

      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(container.firstElementChild).toBe(originalMarkup);
      expect(container).toHaveTextContent("Welcome bryvvn");
    } finally {
      await act(async () => root?.unmount());
      container.remove();
      mocks.user = null;
      mocks.bootstrapped = true;
      mocks.listeners.clear();
    }
  });

  it("waits for persisted auth to bootstrap before revealing the signed-in user", async () => {
    const container = document.createElement("div");
    mocks.user = { username: "bryvvn" };
    mocks.bootstrapped = false;
    container.innerHTML = renderToString(<AuthMarkup />);
    document.body.appendChild(container);

    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(container, <AuthMarkup />);
      });
      expect(container).toHaveTextContent("Sign in");
      expect(mocks.listeners.size).toBe(1);

      await act(async () => {
        mocks.bootstrapped = true;
        mocks.listeners.forEach((listener) => listener());
      });
      expect(container).toHaveTextContent("Welcome bryvvn");
      expect(mocks.listeners.size).toBe(0);
    } finally {
      await act(async () => root?.unmount());
      container.remove();
      mocks.user = null;
      mocks.bootstrapped = true;
      mocks.listeners.clear();
    }
  });
});
