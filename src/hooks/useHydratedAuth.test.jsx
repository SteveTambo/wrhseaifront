import React from "react";
import { act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { describe, expect, it, vi } from "vitest";
import useHydratedAuth from "./useHydratedAuth";

function AuthMarkup() {
  const { user } = useHydratedAuth();
  return <div>{user ? `Welcome ${user.username}` : "Sign in"}</div>;
}

function storeWithUser(user) {
  return configureStore({
    reducer: (state = { auth: { user } }) => state,
  });
}

describe("useHydratedAuth", () => {
  it("keeps the server's signed-out markup through hydration before restoring the user", async () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <Provider store={storeWithUser(null)}>
        <AuthMarkup />
      </Provider>,
    );
    document.body.appendChild(container);

    const originalMarkup = container.firstElementChild;
    const onRecoverableError = vi.fn();
    let root;
    try {
      await act(async () => {
        root = hydrateRoot(
          container,
          <Provider store={storeWithUser({ username: "bryvvn" })}>
            <AuthMarkup />
          </Provider>,
          { onRecoverableError },
        );
      });

      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(container.firstElementChild).toBe(originalMarkup);
      expect(container).toHaveTextContent("Welcome bryvvn");
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });
});
