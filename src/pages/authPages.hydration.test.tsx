import type { ComponentType } from "react";
import { act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { Provider } from "react-redux";
import { ThemeProvider } from "@mui/material/styles";
import {
  createMemoryRouter,
  createStaticHandler,
  createStaticRouter,
  RouterProvider,
  StaticRouterProvider,
} from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppStore } from "../redux/store";
import { muiTheme } from "../lib/muiTheme";
import Login from "./Login/Login";
import Signup from "./Signup/Signup";
import ForgotPassword from "./ForgotPassword/ForgotPassword";
import ResetPassword from "./ResetPassword/ResetPassword";
import Verify from "./Verify/Verify";

// The sign-in, sign-up, password and ticket-verify pages are rendered on the
// server (prerendered or by the Worker) and hydrated. Hydration must adopt the
// server markup without a mismatch warning or a client-side re-render.
const cases: Array<[string, string, ComponentType, string]> = [
  ["login", "/login", Login, "/login"],
  ["signup", "/signup", Signup, "/signup"],
  ["forgot password", "/forgot-password", ForgotPassword, "/forgot-password"],
  [
    "reset password with a token",
    "/reset-password?token=abc",
    ResetPassword,
    "/reset-password",
  ],
  [
    "reset password without a token",
    "/reset-password",
    ResetPassword,
    "/reset-password",
  ],
  [
    "ticket verify with an event date",
    "/verify/abc?date=2026-10-01",
    Verify,
    "/verify/:code",
  ],
];

const spies: Array<ReturnType<typeof vi.spyOn>> = [];
afterEach(() => {
  spies.splice(0).forEach((spy) => spy.mockRestore());
  document.body.innerHTML = "";
});

describe.each(cases)("%s hydration", (_name, url, Page, routePath) => {
  it("adopts the server markup without a hydration warning", async () => {
    const errors: string[] = [];
    spies.push(
      vi.spyOn(console, "error").mockImplementation((...args) => {
        errors.push(args.map(String).join(" "));
      }),
    );
    const routes = [{ path: routePath, element: <Page /> }];
    const handler = createStaticHandler(routes);
    const context = await handler.query(new Request(`http://localhost${url}`));
    if (context instanceof Response) throw new Error("Expected a context.");
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <Provider store={createAppStore()}>
        <ThemeProvider theme={muiTheme}>
          <StaticRouterProvider
            router={createStaticRouter(handler.dataRoutes, context)}
            context={context}
            hydrate={false}
          />
        </ThemeProvider>
      </Provider>,
    );
    document.body.appendChild(container);
    const first = container.firstElementChild;
    const onRecoverableError = vi.fn();
    let root: Root | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(
          container,
          <Provider store={createAppStore()}>
            <ThemeProvider theme={muiTheme}>
              <RouterProvider
                router={createMemoryRouter(routes, { initialEntries: [url] })}
              />
            </ThemeProvider>
          </Provider>,
          { onRecoverableError },
        );
      });
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(container.firstElementChild).toBe(first);
      expect(
        // renderToString inside jsdom always warns about useLayoutEffect.
        errors.filter(
          (message) =>
            /hydrat|did not match|Warning:/i.test(message) &&
            !/useLayoutEffect does nothing on the server/.test(message),
        ),
      ).toEqual([]);
    } finally {
      await act(async () => root?.unmount());
    }
  });
});
