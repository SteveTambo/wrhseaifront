// The explainer and legal pages are mostly static. Rendering each one keeps a
// broken import, a bad data shape or a crashing graphic from shipping, and
// checks the reveal animation shows content once it scrolls into view.
import React from "react";
import { act, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import WhatIsWrhse from "./WhatIsWrhse";
import WhatIsIvana from "../WhatIsIvana/WhatIsIvana";
import WhatIsAgenticAi from "../WhatIsAgenticAi/WhatIsAgenticAi";
import Privacy from "../Legal/Privacy";
import Terms from "../Legal/Terms";
import Eula from "../Legal/Eula";

const page = (element: React.ReactElement) =>
  render(<MemoryRouter>{element}</MemoryRouter>);

describe("static pages", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["What is WRHSE", <WhatIsWrhse key="w" />, /Buy direct from/],
    ["What is IVANA", <WhatIsIvana key="i" />, /./],
    ["Agentic AI Integration", <WhatIsAgenticAi key="a" />, /Connect an agent/],
    ["Privacy", <Privacy key="p" />, /Privacy/],
    ["Terms", <Terms key="t" />, /Terms/],
    ["EULA", <Eula key="e" />, /./],
  ])("%s renders its heading", (_name, element, heading) => {
    page(element);
    expect(screen.getAllByRole("heading", { level: 1 })[0]).toHaveTextContent(
      heading,
    );
  });

  it("explains how to install and use the WRHSE product photo skill", () => {
    page(<WhatIsAgenticAi />);

    expect(
      screen.getByRole("heading", {
        name: /Give product photos the WRHSE look/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/currently a Codex-only skill/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/does not give it access to this photo skill/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/npx --yes wrhse-product-photo-styler@latest --codex/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "npm package" })).toHaveAttribute(
      "href",
      "https://www.npmjs.com/package/wrhse-product-photo-styler",
    );
    expect(
      screen.getByRole("link", { name: "installation guide" }),
    ).toHaveAttribute(
      "href",
      "https://github.com/SteveTambo/wrhseimageskill#readme",
    );
    expect(
      screen.getByText(/it does not change your WRHSE listing/i),
    ).toBeInTheDocument();
  });

  it("explains the current Solana and Arc payment options", () => {
    const { container } = page(<WhatIsWrhse />);
    const section = container.querySelector(".wiwSection--payments");
    if (!section) throw new Error("Payment section was not rendered");

    expect(section).toHaveTextContent(
      /USDC checkout is available on Solana and Arc/,
    );
    expect(section).toHaveTextContent(
      /Arc is WRHSE's only EVM checkout network/,
    );
    expect(section).toHaveTextContent(
      /MetaMask connects through WalletConnect/,
    );
    expect(section).not.toHaveTextContent(/\bBase\b|\bPolygon\b/);
  });

  it("explains the customer-controlled agent buyer checkout test flow", () => {
    const { container } = page(<WhatIsAgenticAi />);
    const section = container.querySelector<HTMLElement>(
      "#agent-buyer-checkouts",
    );
    if (!section)
      throw new Error("Agent buyer checkout section was not rendered");

    expect(section).toHaveTextContent(/checkout:purchase/);
    expect(section).toHaveTextContent(/WRHSE_BUYER_AGENT_KEY/);
    expect(section).toHaveTextContent(/WRHSE_BUYER_SOLANA_SECRET_KEY/);
    expect(section).toHaveTextContent(/WRHSE_ARC_BUYER_AGENT_KEY/);
    expect(section).toHaveTextContent(/WRHSE_ARC_BUYER_PRIVATE_KEY/);
    expect(section).toHaveTextContent(
      /npx --yes wrhse-buyer-mcp@0\.4\.1 setup codex[\s\S]*npx --yes wrhse-buyer-mcp@0\.4\.1 setup copilot[\s\S]*npx --yes wrhse-buyer-mcp@0\.4\.1 setup grok/,
    );
    expect(section).toHaveTextContent(
      /npx --yes wrhse-arc-buyer-mcp@0\.4\.0 setup codex[\s\S]*npx --yes wrhse-arc-buyer-mcp@0\.4\.0 setup copilot/,
    );
    expect(section).toHaveTextContent(/check availability first/i);
    expect(section).toHaveTextContent(/exact available seat IDs/i);
    expect(section).toHaveTextContent(/required approvals must be accepted/i);
    expect(section).toHaveTextContent(/fully restart your selected client/i);
    expect(section).toHaveTextContent(/Arc Testnet/);
    expect(section).toHaveTextContent(/full amount charged/i);
    expect(section).toHaveTextContent(/order subtotal omits VAT and fees/i);
    expect(section).toHaveTextContent(
      /never pay again by retrying the purchase/i,
    );
    expect(
      within(section).getByRole("link", { name: /Workspace → AI Agents/ }),
    ).toHaveAttribute("href", "/account/store/agents");
    expect(
      screen.getByRole("link", { name: "Solana buyer MCP guide" }),
    ).toHaveAttribute(
      "href",
      "https://github.com/SteveTambo/wrhsebuyermcp#readme",
    );
    expect(
      screen.getByRole("link", { name: "Arc buyer MCP guide" }),
    ).toHaveAttribute(
      "href",
      "https://www.npmjs.com/package/wrhse-arc-buyer-mcp",
    );
  });

  it("content is revealed as it scrolls into view, and only once", () => {
    type TestObserver = {
      callback: (entries: Array<{ isIntersecting: boolean }>) => void;
      disconnect: ReturnType<typeof vi.fn>;
    };
    const observers: TestObserver[] = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        callback: TestObserver["callback"];
        disconnect: TestObserver["disconnect"];
        constructor(callback: TestObserver["callback"]) {
          this.callback = callback;
          this.disconnect = vi.fn();
          observers.push(this as TestObserver);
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

describe("What is WRHSE: cinema section", () => {
  it("explains screenings, held places, the door and cancellation", () => {
    const { container } = page(<WhatIsWrhse />);
    const section = container.querySelector(".wiwSection--cinema");
    if (!section) throw new Error("Cinema section was not rendered");
    expect(
      screen.getByRole("heading", { name: /Selling seats to a film/ }),
    ).toBeInTheDocument();
    const steps = section.querySelectorAll(".wiwDoorStep h3");
    expect(Array.from(steps).map((step) => step.textContent)).toEqual([
      "List each screening",
      "Places are held while someone pays",
      "One screening per checkout",
      "A purple and black pass for every seat",
      "Choose the screening, then scan",
      "If a screening is cancelled",
    ]);
    // WRHSE never holds money, so refunds come from the merchant.
    expect(section.textContent).toMatch(/refund from your own wallet/);
  });

  it("shows a purple cinema ticket here and a red event ticket in the events section", () => {
    const { container } = page(<WhatIsWrhse />);
    const cinema = container.querySelector(".wiwSection--cinema .wiwTicketSvg");
    const events = container.querySelector(".wiwSection--door .wiwTicketSvg");
    if (!cinema || !events) throw new Error("Ticket illustrations missing");
    expect(cinema).toHaveAttribute(
      "aria-label",
      expect.stringContaining("cinema ticket"),
    );
    expect(cinema.innerHTML).toContain("CINEMA · ADMIT ONE");
    expect(cinema.innerHTML).toContain("--color-cinema-purple");
    expect(events.innerHTML).toContain("EVENT · ADMIT ONE");
    expect(events.innerHTML).not.toContain("--color-cinema");
  });

  it("sits between the events and collecting sections", () => {
    const { container } = page(<WhatIsWrhse />);
    const order = Array.from(container.querySelectorAll("section")).map(
      (el) => el.className,
    );
    const door = order.findIndex((c) => c.includes("wiwSection--door"));
    const cinema = order.findIndex((c) => c.includes("wiwSection--cinema"));
    const collect = order.findIndex((c) => c.includes("wiwSection--collect"));
    expect(door).toBeLessThan(cinema);
    expect(cinema).toBeLessThan(collect);
  });
});

// What the legal pages promise has to match what the platform does.
describe("legal page content", () => {
  it("the Terms state the transaction fee and the annual public store fee", () => {
    page(<Terms />);
    expect(screen.getByText(/1\.6% transaction fee/)).toBeInTheDocument();
    expect(
      screen.getByText(/150 USDC annual public store fee/),
    ).toHaveTextContent(
      /within a year you have already paid for costs nothing more/,
    );
  });

  it("the Privacy Policy covers the mailing list the sign-up forms link to", () => {
    page(<Privacy />);
    expect(
      screen.getByText(/if you sign up to the newsletter/),
    ).toBeInTheDocument();
    expect(screen.getByText(/decides which local stores/)).toBeInTheDocument();
    expect(
      screen.getByText(/if you save a checkout profile and enable autofill/),
    ).toBeInTheDocument();
  });

  it("the EULA links the other policies inside the app", () => {
    page(<Eula />);
    expect(
      screen.getByRole("link", { name: "Terms of Service" }),
    ).toHaveAttribute("href", "/terms");
    expect(
      screen.getByRole("link", { name: "Privacy Policy" }),
    ).toHaveAttribute("href", "/privacy");
  });
});
