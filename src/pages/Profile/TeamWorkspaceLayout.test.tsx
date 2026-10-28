import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import TeamWorkspaceLayout, { AssignedProducts } from "./TeamWorkspaceLayout";
import TeamWorkspaceMyTeams from "./TeamWorkspaceMyTeams";
import { useStoreSession } from "../StoreSetup/StoreSessionContext";

const mocks = vi.hoisted(() => ({
  workspaces: vi.fn(),
  ticket: vi.fn(),
  profileTeam: vi.fn(),
}));
vi.mock("../../api/accountApi", () => ({
  fetchTeamWorkspaces: mocks.workspaces,
}));
vi.mock("../../api/storeTicketApi", () => ({
  fetchTicketByCode: mocks.ticket,
}));
vi.mock("./useProfileTeamManagement", () => ({
  default: mocks.profileTeam,
}));
const workspace = {
  tenantSlug: "assigned-store",
  name: "Assigned store",
  isOwner: false,
  products: [{ id: 7, title: "Assigned event", eventStage: "advance" }],
};
function Scanner() {
  const session = useStoreSession();
  return (
    <p>
      Scanner: {session.tenantSlug} / {String(session.teamAccess)}
    </p>
  );
}
function renderWorkspace(path = "/account/team") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/account/team" element={<TeamWorkspaceLayout />}>
            <Route index element={<AssignedProducts />} />
            <Route path="tickets" element={<Scanner />} />
            <Route path="orders" element={<Scanner />} />
            <Route path="members" element={<TeamWorkspaceMyTeams />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.workspaces.mockResolvedValue([workspace]);
  mocks.profileTeam.mockReturnValue({
    teamProps: {
      teamError: null,
      teamSuccess: null,
      handleAddTeamMember: vi.fn(),
      teamProductId: "ALL",
      setTeamProductId: vi.fn(),
      setTeamPage: vi.fn(),
      teamProducts: [],
      teamMemberUsername: "",
      setTeamMemberUsername: vi.fn(),
      teamLoading: false,
      teamOtpSending: false,
      teamMembers: [],
      removingId: null,
      handleRemoveTeamMember: vi.fn(),
      teamTotalCount: 0,
      teamPage: 1,
      teamFetching: false,
    },
    teamDialogProps: {
      open: false,
      username: "",
      code: "",
      onCodeChange: vi.fn(),
      verifying: false,
      sending: false,
      error: null,
      onClose: vi.fn(),
      onSubmit: vi.fn(),
      onResend: vi.fn(),
    },
  });
});
describe("Assigned team workspace", () => {
  it("opens assigned products without requesting payments or merchant onboarding", async () => {
    renderWorkspace();
    expect(await screen.findByText(/Assigned event/)).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Products" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Event tickets")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Scan tickets" })).toHaveAttribute(
      "href",
      "/account/team/tickets?store=assigned-store",
    );
    expect(
      screen.queryByRole("link", { name: "Manage your store products" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My Teams" })).toHaveAttribute(
      "href",
      "/account/team/members?store=assigned-store",
    );
    expect(screen.getByRole("link", { name: "Tickets" })).toHaveAttribute(
      "href",
      "/account/team/tickets?store=assigned-store",
    );
    expect(screen.queryByText(/Payments setup/)).not.toBeInTheDocument();
  });
  it("routes each assigned product to its matching scanner", async () => {
    mocks.workspaces.mockResolvedValue([
      {
        ...workspace,
        products: [
          ...workspace.products,
          { id: 8, title: "Assigned hoodie", tenantSlug: "assigned-store" },
        ],
      },
    ]);
    renderWorkspace();
    expect(
      await screen.findByRole("link", { name: "Scan tickets" }),
    ).toHaveAttribute("href", "/account/team/tickets?store=assigned-store");
    expect(
      screen.getByRole("link", { name: "Collect orders" }),
    ).toHaveAttribute("href", "/account/team/orders?store=assigned-store");
  });
  it("keeps My Teams in the assigned workspace for non-owners", async () => {
    renderWorkspace();
    await screen.findByText(/Assigned event/);
    await userEvent.click(screen.getByRole("link", { name: "My Teams" }));
    expect(
      await screen.findByText(/Only the store owner can manage team members/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "My Teams" }),
    ).toBeInTheDocument();
  });
  it("uses the account-settings team manager for store owners", async () => {
    mocks.workspaces.mockResolvedValue([{ ...workspace, isOwner: true }]);
    renderWorkspace("/account/team/members?store=assigned-store");
    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
    expect(screen.getByText("Team members")).toBeInTheDocument();
    expect(mocks.profileTeam).toHaveBeenCalledWith("team");
  });
  it("offers store product management to an owner", async () => {
    mocks.workspaces.mockResolvedValue([{ ...workspace, isOwner: true }]);
    renderWorkspace();
    expect(
      await screen.findByRole("link", { name: "Manage your store products" }),
    ).toHaveAttribute("href", "/account/store/products");
  });
  it("supplies the assigned store context to scanners", async () => {
    renderWorkspace("/account/team/orders?store=assigned-store");
    expect(
      await screen.findByText("Scanner: assigned-store / true"),
    ).toBeInTheDocument();
  });
  it("chooses the store from an authorized ticket when arriving from its QR", async () => {
    mocks.workspaces.mockResolvedValue([
      { ...workspace, tenantSlug: "other-store", name: "Other" },
      workspace,
    ]);
    mocks.ticket.mockResolvedValue({ tenantSlug: "assigned-store" });
    renderWorkspace("/account/team/tickets?code=buyer-code");
    expect(
      await screen.findByText("Scanner: assigned-store / true"),
    ).toBeInTheDocument();
    expect(mocks.ticket).toHaveBeenCalledWith("buyer-code");
  });
  it("does not render a scanner for a revoked store selection", async () => {
    renderWorkspace("/account/team/tickets?store=revoked-store");
    expect(
      await screen.findByText(/no longer have access/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Scanner:/)).not.toBeInTheDocument();
    await userEvent.selectOptions(
      screen.getByLabelText("Store"),
      "assigned-store",
    );
    expect(
      await screen.findByText("Scanner: assigned-store / true"),
    ).toBeInTheDocument();
  });
  it("shows an actionable empty state when no products are assigned", async () => {
    mocks.workspaces.mockResolvedValue([]);
    renderWorkspace();
    expect(
      await screen.findByText(/No products have been assigned/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My Teams" })).toBeInTheDocument();
  });
});
