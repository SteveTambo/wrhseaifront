// The explainer, legal, contact and status pages and the footer are
// prerendered, so the first browser render has to produce the server's markup.
// Each one is rendered to a string, then hydrated over that string; a mismatch
// shows up as a console error or a recoverable error.
import type { ReactElement } from "react";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { MemoryRouter, StaticRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../i18n";
import WhatIsWrhse from "./WhatIsWrhse";
import WhatIsIvana from "../WhatIsIvana/WhatIsIvana";
import WhatIsAgenticAi from "../WhatIsAgenticAi/WhatIsAgenticAi";
import Terms from "../Legal/Terms";
import Privacy from "../Legal/Privacy";
import Eula from "../Legal/Eula";
import Contact from "../Contact/Contact";
import Status from "../Status/Status";
import Footer from "../../components/Footer/Footer";

const PAGES: Array<[string, string, () => ReactElement]> = [
  ["What is WRHSE", "/what-is-wrhse", () => <WhatIsWrhse />],
  ["What is IVANA", "/what-is-ivana", () => <WhatIsIvana />],
  [
    "Agentic AI Integration",
    "/agentic-ai-integration",
    () => <WhatIsAgenticAi />,
  ],
  ["Terms", "/terms", () => <Terms />],
  ["Privacy", "/privacy", () => <Privacy />],
  ["EULA", "/eula", () => <Eula />],
  ["Contact", "/contact", () => <Contact />],
  ["Status", "/status", () => <Status />],
  ["Footer", "/", () => <Footer />],
];

describe("static pages hydrate without a mismatch", () => {
  let errors: Array<unknown[]>;

  beforeEach(() => {
    errors = [];
    vi.spyOn(console, "error").mockImplementation((...args) => {
      errors.push(args);
    });
    // Status loads in an effect; keep it pending so the first render is the
    // only one under test.
    vi.stubGlobal("fetch", () => new Promise(() => {}));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each(PAGES)("%s", async (_name, path, element) => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <StaticRouter location={path}>{element()}</StaticRouter>,
    );
    document.body.appendChild(container);
    const first = container.firstElementChild;
    expect(first).not.toBeNull();

    const onRecoverableError = vi.fn();
    let root: Root | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(
          container,
          <MemoryRouter initialEntries={[path]}>{element()}</MemoryRouter>,
          { onRecoverableError },
        );
      });
      expect(onRecoverableError).not.toHaveBeenCalled();
      const hydration = errors.filter((args) =>
        /hydrat|did not match|Warning:/i.test(String(args[0])),
      );
      expect(hydration).toEqual([]);
      expect(container.firstElementChild).toBe(first);
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });
});

// The server HTML holds every reveal at opacity 0 until the page script has
// hydrated. The hero is on screen at first paint, so its reveal is a CSS
// animation that needs no script.
const here = dirname(fileURLToPath(import.meta.url));

describe("hero reveal does not wait for hydration", () => {
  const hero = readFileSync(resolve(here, "styles/_hero.scss"), "utf8");
  const page = readFileSync(resolve(here, "WhatIsWrhse.scss"), "utf8");

  it("animates hero reveals in CSS and ends where isVisible does", () => {
    expect(hero).toMatch(/\.wiwHero \.wiwReveal \{\s*animation: wiwRevealIn/);
    expect(page).toMatch(
      /@keyframes wiwRevealIn \{[^@]*to \{\s*opacity: 1;\s*transform: translate3d\(0, 0, 0\);/,
    );
  });

  it("drops the animation for reduced motion", () => {
    const reduced = page.slice(page.indexOf("prefers-reduced-motion"));
    expect(reduced).toMatch(/\.wiwHero \.wiwReveal \{[^}]*animation: none;/);
  });
});

// A reload keeps the router state of the last navigation (history.state), so
// the client's first render on /contact can carry a prefill the server never
// saw. The prefilled form must still hydrate cleanly.
describe("contact page reloaded with a prefill in history state", () => {
  it("hydrates, then shows the prefilled form", async () => {
    const errors: unknown[][] = [];
    vi.spyOn(console, "error").mockImplementation((...args) => {
      errors.push(args);
    });
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <StaticRouter location="/contact">
        <Contact />
      </StaticRouter>,
    );
    document.body.appendChild(container);
    const onRecoverableError = vi.fn();
    let root: Root | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(
          container,
          <MemoryRouter
            initialEntries={[
              {
                pathname: "/contact",
                state: { prefill: { name: "Bo", message: "Hello there" } },
              },
            ]}
          >
            <Contact />
          </MemoryRouter>,
          { onRecoverableError },
        );
      });
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(
        errors.filter((a) => /did not match|hydrat/i.test(String(a[0]))),
      ).toEqual([]);
      expect(
        container.querySelector<HTMLInputElement>("input[name=name]")?.value,
      ).toBe("Bo");
      expect(container.querySelector("textarea")?.value).toBe("Hello there");
      expect(container.textContent).toContain("11/5000");
    } finally {
      await act(async () => root?.unmount());
      container.remove();
      vi.restoreAllMocks();
    }
  });
});
