import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import TeamWorkspaceLayout, { AssignedProducts } from "./TeamWorkspaceLayout";
import { useStoreSession } from "../StoreSetup/StoreSessionContext";

const mocks = vi.hoisted(() => ({ workspaces: vi.fn(), ticket: vi.fn() }));
vi.mock("../../api/accountApi", () => ({
  fetchTeamWorkspaces: mocks.workspaces,
}));
vi.mock("../../api/storeTicketApi", () => ({
  fetchTicketByCode: mocks.ticket,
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
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.workspaces.mockResolvedValue([workspace]);
});
describe("Assigned team workspace", () => {
  it("opens assigned products without requesting payments or merchant onboarding", async () => {
    renderWorkspace();
    expect(await screen.findByText(/Assigned event/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tickets" })).toHaveAttribute(
      "href",
      "/account/team/tickets?store=assigned-store",
    );
    expect(screen.queryByText(/Payments setup/)).not.toBeInTheDocument();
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
