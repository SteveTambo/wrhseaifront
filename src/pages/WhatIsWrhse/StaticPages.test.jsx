// The explainer and legal pages are mostly static. Rendering each one keeps a
// broken import, a bad data shape or a crashing graphic from shipping, and
// checks the reveal animation shows content once it scrolls into view.
import React from "react";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import WhatIsWrhse from "./WhatIsWrhse";
import WhatIsIvana from "../WhatIsIvana/WhatIsIvana";
import Privacy from "../Legal/Privacy";
import Terms from "../Legal/Terms";
import Eula from "../Legal/Eula";

const page = (/** @type {React.ReactElement} */ element) =>
  render(<MemoryRouter>{element}</MemoryRouter>);

describe("static pages", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["What is WRHSE", <WhatIsWrhse key="w" />, /Buy direct from/],
    ["What is IVANA", <WhatIsIvana key="i" />, /./],
    ["Privacy", <Privacy key="p" />, /Privacy/],
    ["Terms", <Terms key="t" />, /Terms/],
    ["EULA", <Eula key="e" />, /./],
  ])("%s renders its heading", (_name, element, heading) => {
    page(element);
    expect(screen.getAllByRole("heading", { level: 1 })[0]).toHaveTextContent(
      heading,
    );
  });

  it("content is revealed as it scrolls into view, and only once", () => {
    /** @type {Array<{ callback: (entries: Array<{ isIntersecting: boolean }>) => void, disconnect: import("vitest").Mock }>} */
    const observers = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        /** @param {(entries: Array<{ isIntersecting: boolean }>) => void} callback */
        constructor(callback) {
          this.callback = callback;
          this.disconnect = vi.fn();
          observers.push(this);
        }
        observe() {}
      },
    );
    const { container } = page(<WhatIsWrhse />);
    expect(container.querySelector(".wiwReveal.isVisible")).toBeNull();
    act(() => observers[0].callback([{ isIntersecting: false }]));
    expect(observers[0].disconnect).not.toHaveBeenCalled();
    act(() => observers[0].callback([{ isIntersecting: true }]));
    expect(container.querySelector(".wiwReveal.isVisible")).not.toBeNull();
    expect(observers[0].disconnect).toHaveBeenCalled();
  });
});
