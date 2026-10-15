import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import useNavbarScroll from "./useNavbarScroll";

function Harness() {
  const { scrolled, navRef } = useNavbarScroll();
  return <nav ref={navRef} data-scrolled={scrolled} />;
}

describe("useNavbarScroll", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.style.removeProperty("--navTotalH");
  });

  it("publishes navbar height and tracks the scroll threshold", () => {
    /** @type {(entries: ResizeObserverEntry[]) => void} */
    let resize;
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(
          /** @type {(entries: ResizeObserverEntry[]) => void} */ callback,
        ) {
          resize = callback;
        }
        observe(/** @type {HTMLElement} */ target) {
          Object.defineProperty(target, "offsetHeight", {
            configurable: true,
            value: 72,
          });
          resize([
            /** @type {ResizeObserverEntry} */ (
              /** @type {unknown} */ ({ target })
            ),
          ]);
        }
        disconnect() {
          disconnect();
        }
      },
    );
    Object.defineProperty(window, "scrollY", { configurable: true, value: 4 });
    const { container, unmount } = render(<Harness />);
    const nav = container.querySelector("nav");
    if (!nav) throw new Error("Navbar element was not rendered");
    expect(document.documentElement.style.getPropertyValue("--navTotalH")).toBe(
      "72px",
    );
    expect(nav).toHaveAttribute("data-scrolled", "false");

    Object.defineProperty(window, "scrollY", { configurable: true, value: 5 });
    act(() => window.dispatchEvent(new Event("scroll")));
    expect(nav).toHaveAttribute("data-scrolled", "true");

    Object.defineProperty(nav, "offsetHeight", {
      configurable: true,
      value: 80,
    });
    act(() =>
      resize([
        /** @type {ResizeObserverEntry} */ (
          /** @type {unknown} */ ({ target: nav })
        ),
      ]),
    );
    expect(document.documentElement.style.getPropertyValue("--navTotalH")).toBe(
      "80px",
    );
    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
