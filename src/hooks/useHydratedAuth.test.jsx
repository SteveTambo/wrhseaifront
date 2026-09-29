// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ user: null }));

vi.mock("react-redux", () => ({
  useSelector: (selector) => selector({ auth: { user: mocks.user } }),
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
    let root;
    try {
      mocks.user = { username: "bryvvn" };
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
    }
  });
});
