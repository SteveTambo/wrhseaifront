import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { http } from "../../api/httpClient";
import CustomerWorkspace from "./CustomerWorkspace";
import CustomerWorkspaceTickets from "./CustomerWorkspaceTickets";

const mocks = vi.hoisted(() => ({
  translate: (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${JSON.stringify(values)}` : key,
}));

vi.mock("../../api/httpClient", () => ({
  http: { get: vi.fn() },
}));

vi.mock("../../i18n", () => ({
  useTranslation: () => ({ t: mocks.translate }),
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

  it("masks ticket credentials until requested and loads private buyer tickets", async () => {
    vi.mocked(http.get).mockResolvedValue({
      data: {
        data: [
          {
            id: "ticket-1",
            code: "private-ticket-code",
            productTitle: "Opening night",
            eventDate: "2026-12-20T00:00:00.000Z",
            redeemedAt: "2026-12-21T15:00:00.000Z",
            admissionKind: null,
            seat: null,
            status: "REDEEMED",
          },
        ],
        page: 1,
        pageSize: 20,
        totalCount: 1,
      },
    } as never);

    render(<CustomerWorkspaceTickets />);

    expect(await screen.findByText("Opening night")).toBeTruthy();
    expect(screen.getByText("customerWorkspace.ticketAdmittedOn")).toBeTruthy();
    const admittedDate = new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
    }).format(new Date("2026-12-21T15:00:00.000Z"));
    expect(screen.getByText(admittedDate)).toBeTruthy();
    expect(screen.getByText("••••••••")).toBeTruthy();
    expect(screen.queryByText("private-ticket-code")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", {
        name: "customerWorkspace.showTicketCode",
      }),
    );
    expect(await screen.findByText("private-ticket-code")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "customerWorkspace.hideTicketCode",
      }),
    );
    expect(screen.queryByText("private-ticket-code")).toBeNull();

    await waitFor(() => {
      expect(document.querySelector(".customerTicketQrImage")).toBeTruthy();
    });
    const qr = document.querySelector(".customerTicketQrImage");
    expect(qr).toHaveAttribute("aria-hidden", "true");
    expect(qr).toHaveClass("customerTicketQrImage--blurred");
    fireEvent.click(
      screen.getByRole("button", { name: "customerWorkspace.showQr" }),
    );
    expect(qr).toHaveAttribute("aria-hidden", "false");
    fireEvent.click(
      screen.getByRole("button", { name: "customerWorkspace.hideQr" }),
    );
    expect(qr).toHaveAttribute("aria-hidden", "true");
    expect(http.get).toHaveBeenCalledWith(
      "/tickets/mine",
      expect.objectContaining({ params: { page: 1, pageSize: 20 } }),
    );
  });

  it("shows ticket-card skeletons without a visible loading placeholder", () => {
    vi.mocked(http.get).mockReturnValue(new Promise<never>(() => {}));

    const { container } = render(<CustomerWorkspaceTickets />);

    expect(container.querySelectorAll(".customerTicketSkeleton")).toHaveLength(
      3,
    );
    expect(screen.queryByText("customerWorkspace.ticketsLoading")).toBeNull();
  });

  it("shows private Orders and Tickets navigation only in the signed-in workspace", () => {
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
