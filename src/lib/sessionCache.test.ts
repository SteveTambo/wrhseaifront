import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { createAppStore } from "../redux/store";
import { logout, setCredentials, refreshCredentials } from "../redux/authSlice";

const user = { id: "a", username: "Alice", email: "a@example.com" };

describe("account cache isolation", () => {
  it("removes private caches on logout while preserving public catalog data", () => {
    const client = new QueryClient();
    const store = createAppStore({ queryCache: client });
    store.dispatch(setCredentials({ user }));
    client.setQueryData(["account-profile", { accountId: "a" }], user);
    client.setQueryData(
      ["merchant-products-overview", { accountId: "a" }],
      [{ id: 1 }],
    );
    client.setQueryData(["areas"], [{ slug: "food" }]);
    client.setQueryData(
      ["merchant-product-drafts", "x", { accountId: "a" }],
      [{ id: 2 }],
    );
    client.setQueryData(["merchantSidebar", "a", "orders"], 3);
    store.dispatch(logout());
    expect(
      client.getQueryData(["merchant-product-drafts", "x", { accountId: "a" }]),
    ).toBeUndefined();
    expect(
      client.getQueryData(["merchantSidebar", "a", "orders"]),
    ).toBeUndefined();
    expect(
      client.getQueryCache().findAll({ queryKey: ["account-profile"] }),
    ).toHaveLength(0);
    expect(
      client.getQueryData(["merchant-products-overview", { accountId: "a" }]),
    ).toBeUndefined();
    expect(client.getQueryData(["areas"])).toEqual([{ slug: "food" }]);
  });

  it("cancels outstanding reads when changing accounts", async () => {
    const client = new QueryClient();
    const store = createAppStore({ queryCache: client });
    store.dispatch(setCredentials({ user }));
    let finish: (value: unknown) => void = () => {};
    const pending = client
      .fetchQuery({
        queryKey: ["merchant-products-overview", { accountId: "a" }],
        queryFn: () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      })
      .catch(() => undefined);
    store.dispatch(setCredentials({ user: { ...user, id: "b" } }));
    finish([{ title: "Alice's private product" }]);
    await pending;
    expect(
      client
        .getQueryCache()
        .findAll({ queryKey: ["merchant-products-overview"] }),
    ).toHaveLength(0);
  });

  it("ignores background profile replies after logout or account replacement", () => {
    const store = createAppStore();
    store.dispatch(setCredentials({ user }));
    store.dispatch(logout());
    store.dispatch(refreshCredentials({ user, expectedUserId: "a" }));
    expect(store.getState().auth.user).toBeNull();
    store.dispatch(setCredentials({ user: { ...user, id: "b" } }));
    store.dispatch(refreshCredentials({ user, expectedUserId: "a" }));
    expect(store.getState().auth.user?.id).toBe("b");
  });

  it("purges team caches, and notices a user with no id signing out", () => {
    const client = new QueryClient();
    const store = createAppStore({ queryCache: client });
    // A persisted user from an older shape has no id.
    const noId = { username: "No Id" } as unknown as Parameters<
      typeof setCredentials
    >[0]["user"];
    store.dispatch(setCredentials({ user: noId }));
    client.setQueryData(["team-workspaces", { accountId: "undefined" }], [1]);
    client.setQueryData(["team-ticket-context", "c"], [1]);
    store.dispatch(logout());
    expect(client.getQueryCache().findAll()).toHaveLength(0);
  });
});
