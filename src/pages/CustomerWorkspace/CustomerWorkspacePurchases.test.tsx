import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { http } from "../../api/httpClient";
import CustomerWorkspace from "./CustomerWorkspace";
import CustomerWorkspaceOrders from "./CustomerWorkspaceOrders";
import CustomerWorkspaceTickets from "./CustomerWorkspaceTickets";

const { translate } = vi.hoisted(() => ({
  translate: (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${JSON.stringify(values)}` : key,
}));

vi.mock("../../api/httpClient", () => ({
  http: { get: vi.fn() },
}));

vi.mock("../../i18n", () => ({
  useTranslation: () => ({
    t: translate,
  }),
}));

vi.mock("../../i18n/lazy", () => ({ default: {} }));

vi.mock("react-redux", () => ({
  useSelector: () => ({ accountMode: "CONSUMER" }),
}));

vi.mock("qrcode", () => ({
  default: { toDataURL: vi.fn(async () => "data:image/png;base64,test") },
}));

describe("customer workspace purchases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads only the signed-in buyer's orders and explains an empty account", async () => {
    vi.mocked(http.get).mockResolvedValue({
      data: { data: [], page: 1, pageSize: 20, totalCount: 0 },
    } as never);

    render(<CustomerWorkspaceOrders />);

    expect(
      await screen.findByText("customerWorkspace.ordersEmptyTitle"),
    ).toBeTruthy();
    expect(
      await screen.findByText("customerWorkspace.ordersEmpty"),
    ).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith(
      "/orders/mine",
      expect.objectContaining({
        params: { page: 1, pageSize: 20 },
      }),
    );
  });

  it("shows owner ticket codes and requests the private buyer ticket endpoint", async () => {
    vi.mocked(http.get).mockResolvedValue({
      data: {
        data: [
          {
            id: "ticket-1",
            code: "private-ticket-code",
            productTitle: "Opening night",
            eventDate: "2026-12-20T00:00:00.000Z",
            admissionKind: null,
            seat: null,
            status: "VALID",
          },
        ],
        page: 1,
        pageSize: 20,
        totalCount: 1,
      },
    } as never);

    render(<CustomerWorkspaceTickets />);

    expect(await screen.findByText("Opening night")).toBeTruthy();
    expect(await screen.findByText("private-ticket-code")).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith(
      "/tickets/mine",
      expect.objectContaining({
        params: { page: 1, pageSize: 20 },
      }),
    );
  });

  it("provides private Orders and Tickets navigation only in the signed-in workspace", () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/account/customer"]}>
        <Routes>
          <Route path="/account/customer" element={<CustomerWorkspace />}>
            <Route path="orders" element={<div />} />
            <Route path="tickets" element={<div />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("link", { name: "customerWorkspace.ordersTab" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "customerWorkspace.ticketsTab" }),
    ).toBeTruthy();

    unmount();
    render(
      <MemoryRouter initialEntries={["/customer-workspace-preview"]}>
        <Routes>
          <Route
            path="/customer-workspace-preview"
            element={<CustomerWorkspace previewMode />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.queryByRole("link", { name: "customerWorkspace.ordersTab" }),
    ).toBeNull();
    expect(
      screen.queryByRole("link", { name: "customerWorkspace.ticketsTab" }),
    ).toBeNull();
  });
});
