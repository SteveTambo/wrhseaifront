import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WhatIsIvana from "./WhatIsIvana";

function renderPage() {
  return render(
    <MemoryRouter>
      <WhatIsIvana />
    </MemoryRouter>,
  );
}

describe("What is IVANA: scan to pay", () => {
  it("explains Solana Pay QR payment in its own section", () => {
    renderPage();

    const section = document.getElementById("scan");
    expect(section).not.toBeNull();
    const scoped = within(/** @type {HTMLElement} */ (section));
    expect(
      scoped.getByRole("heading", { level: 2, name: /Scan the code/ }),
    ).toBeVisible();
    expect(scoped.getByText(/Solana Pay QR code/)).toBeVisible();
    for (const step of [
      "Show the code",
      "Scan with a phone",
      "Approve in the wallet",
      "Settled on chain",
    ]) {
      expect(scoped.getByRole("heading", { name: step })).toBeVisible();
    }
  });

  it("describes the illustration and says its code is not a real one", () => {
    renderPage();

    const graphic = screen.getByRole("img", {
      name: /illustration of scan to pay/i,
    });
    expect(graphic).toHaveAccessibleName(/example, not a real one/i);
    expect(
      within(
        /** @type {HTMLElement} */ (document.getElementById("scan")),
      ).getByText(/not a payable one/i),
    ).toBeInTheDocument();
  });

  it("shows the two SDK calls and links to the SDK safely", () => {
    renderPage();

    const code = screen.getByText(/solanaPayUrl\(intentId, "USDC"\)/);
    expect(code).toHaveTextContent("waitForSolanaPayment");
    const link = screen.getByRole("link", { name: /the SDK on GitHub/i });
    expect(link).toHaveAttribute(
      "href",
      "https://github.com/SteveTambo/ivana-checkout-sdk",
    );
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("lists where scan to pay fits", () => {
    renderPage();

    for (const use of [
      "Desktop checkout on WRHSE",
      "Market stalls",
      "Pop-up stores",
      "Event doors",
    ]) {
      expect(screen.getByText(use)).toBeVisible();
    }
  });
});

describe("What is IVANA: more networks", () => {
  it("explains paying on Base and Polygon with Phantom, USDC only", () => {
    renderPage();
    const section = document.getElementById("networks");
    expect(section).not.toBeNull();
    const scoped = within(/** @type {HTMLElement} */ (section));
    expect(
      scoped.getByRole("heading", { level: 2, name: /Base and Polygon too/ }),
    ).toBeVisible();
    for (const step of [
      "Connect Phantom",
      "Pick a network",
      "Approve each share",
      "Checked transfer by transfer",
    ]) {
      expect(scoped.getByRole("heading", { name: step })).toBeVisible();
    }
    expect(scoped.getByText("USDC only")).toBeVisible();
    expect(scoped.getByText(/test networks for now/)).toBeVisible();
  });
});
