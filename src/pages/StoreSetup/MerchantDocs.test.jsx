import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import MerchantDocs from "./MerchantDocs";
import { setAppLanguage } from "../../i18n";

vi.mock("../../components/MerchantSidebar/MerchantSidebar", () => ({
  default: () => <nav aria-label="Merchant workspace">Merchant sidebar</nav>,
}));

function LocationControls() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <div>
      <output data-testid="location">{location.search}</output>
      <button type="button" onClick={() => navigate(-1)}>
        Previous guide
      </button>
      <button type="button" onClick={() => navigate(1)}>
        Next guide
      </button>
    </div>
  );
}

function renderDocs(initialEntry = "/account/store/docs") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationControls />
      <Routes>
        <Route path="/account/store/docs" element={<MerchantDocs />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("MerchantDocs", () => {
  it("shows the guides in the language chosen after the page loaded", async () => {
    renderDocs();
    expect(screen.getAllByText("Products").length).toBeGreaterThan(0);

    await setAppLanguage("sw");
    try {
      // The area names come from the guide catalogue, not from this page.
      await waitFor(() =>
        expect(screen.getAllByText("Bidhaa").length).toBeGreaterThan(0),
      );
      expect(screen.queryAllByText("Products")).toHaveLength(0);
    } finally {
      await setAppLanguage("en");
    }
  });

  it("opens the default Products guide and canonicalizes the URL", async () => {
    renderDocs();

    expect(
      screen.getByRole("heading", { name: "Documents" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Merchant sidebar")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Create and manage products" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(
        "area=products&topic=owned",
      ),
    );
  });

  it("keeps selected area and topic in browser history", async () => {
    renderDocs("/account/store/docs?area=products&topic=owned");

    fireEvent.click(screen.getByRole("tab", { name: "Shared with me" }));
    expect(
      await screen.findByRole("heading", {
        name: "Work with products shared to you",
      }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("topic=shared");

    fireEvent.click(screen.getByRole("tab", { name: "Orders" }));
    expect(
      await screen.findByRole("heading", { name: "Fulfil current orders" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Previous guide" }));
    expect(
      await screen.findByRole("heading", {
        name: "Work with products shared to you",
      }),
    ).toBeInTheDocument();
  });

  it("falls back from unknown area and topic values", async () => {
    renderDocs("/account/store/docs?area=unknown&topic=bad");

    expect(
      screen.getByRole("heading", { name: "Create and manage products" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(
        "area=products&topic=owned",
      ),
    );
  });

  it("supports arrow-key navigation across area tabs", () => {
    renderDocs("/account/store/docs?area=products&topic=owned");
    const productsTab = screen.getAllByRole("tab", { name: "Products" })[0];

    fireEvent.keyDown(productsTab, { key: "ArrowRight" });

    expect(screen.getByRole("tab", { name: "Orders" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("shows WRHSE setup instructions for Codex and Claude Code", async () => {
    renderDocs("/account/store/docs?area=agents&topic=codex");

    expect(
      screen.getByRole("heading", { name: "Connect Codex to WRHSE" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/codex mcp add wrhse --url/)).toBeInTheDocument();
    expect(screen.getByText(/List my WRHSE store areas/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Claude Code" }));

    expect(
      await screen.findByRole("heading", {
        name: "Connect Claude Code to WRHSE",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Bearer \$\{WRHSE_AGENT_KEY\}/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("upload_image", { selector: "code" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/api\/merchant-agent\/images\?purpose=product/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("upload_image", { selector: "code" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/claude mcp list/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "GitHub Copilot" }));
    expect(
      await screen.findByRole("heading", {
        name: "Connect GitHub Copilot to WRHSE",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("%USERPROFILE%\\.copilot\\mcp-config.json", {
        selector: "code",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Bearer \$\{WRHSE_AGENT_KEY\}/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Set the key before starting VS Code/),
    ).toBeInTheDocument();
    expect(screen.getByText(/tools.*do not appear/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "OpenCode" }));
    expect(
      await screen.findByRole("heading", {
        name: "Connect OpenCode to WRHSE",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("npm install -g opencode-ai")).toBeInTheDocument();
    expect(
      screen.getByText("%USERPROFILE%\\.config\\opencode\\opencode.json", {
        selector: "code",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Bearer \{env:WRHSE_AGENT_KEY\}/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /OpenCode download/ }),
    ).toHaveAttribute("href", "https://opencode.ai/download");
  });
});
