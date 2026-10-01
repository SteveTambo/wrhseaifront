import React from "react";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import AssistantWidget from "./AssistantWidget";

// The panel is lazy-loaded. Load it once up front, as a warm browser cache
// would, so the fake-timer tests below aren't racing its first import.
beforeAll(async () => {
  await import("./AssistantPanel");
});

const supportApi = vi.hoisted(() => ({
  fetchSupportAvailability: vi.fn(),
  fetchSupportMessages: vi.fn(),
  endSupportChat: vi.fn(),
  newSupportToken: vi.fn(),
  sendSupportMessage: vi.fn(),
  startSupportChat: vi.fn(),
}));

vi.mock("../../api/supportApi", () => supportApi);
vi.mock("../../api/storeApi", () => ({ fetchMySavedTenantApiKey: vi.fn() }));
vi.mock("../../api/assistantApi", () => ({
  answerTodayMerchantMetric: vi.fn(),
  askAssistant: vi.fn(),
  askMerchantAssistant: vi.fn(),
}));
vi.mock("../../hooks/useBackButton", () => ({ default: vi.fn() }));
vi.mock("../TicketScanner/TicketScanner", () => ({
  default: () => null,
  isScanSupported: () => false,
}));

function renderWidget() {
  const store = configureStore({
    reducer: { auth: (state = { user: null }) => state },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <AssistantWidget />
      </MemoryRouter>
    </Provider>,
  );
}

describe("live support updates", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    sessionStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows support when an agent comes online without reloading", async () => {
    supportApi.fetchSupportAvailability
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);

    renderWidget();
    fireEvent.click(screen.getByRole("button", { name: "Open assistant" }));
    await act(async () => {});
    expect(
      screen.queryByRole("button", { name: /talk to a person/i }),
    ).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(
      screen.getByRole("button", { name: /talk to a person/i }),
    ).toBeInTheDocument();
  });

  it("stops checking availability in a background tab and resumes on return", async () => {
    let hidden = false;
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => hidden,
    });
    try {
      supportApi.fetchSupportAvailability.mockResolvedValue(false);
      renderWidget();
      fireEvent.click(screen.getByRole("button", { name: "Open assistant" }));
      await act(async () => {});
      expect(supportApi.fetchSupportAvailability).toHaveBeenCalledTimes(1);

      hidden = true;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
      });
      // The check already scheduled runs once, sees the tab is hidden, and
      // nothing is scheduled after it.
      expect(supportApi.fetchSupportAvailability).toHaveBeenCalledTimes(1);

      hidden = false;
      await act(async () => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      expect(supportApi.fetchSupportAvailability).toHaveBeenCalledTimes(2);
    } finally {
      Reflect.deleteProperty(document, "hidden");
    }
  });

  it("does not start another availability check while one is still pending", async () => {
    /** @type {(available: boolean) => void} */
    let resolveCheck = () => {};
    supportApi.fetchSupportAvailability.mockReturnValue(
      new Promise((resolve) => {
        resolveCheck = resolve;
      }),
    );
    renderWidget();
    fireEvent.click(screen.getByRole("button", { name: "Open assistant" }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(supportApi.fetchSupportAvailability).toHaveBeenCalledTimes(1);

    supportApi.fetchSupportAvailability.mockResolvedValue(true);
    await act(async () => {
      resolveCheck(false);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(supportApi.fetchSupportAvailability).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole("button", { name: /talk to a person/i }),
    ).toBeInTheDocument();
  });

  it("shows an agent pickup and reply in an existing chat without reloading", async () => {
    sessionStorage.setItem(
      "wrhse.supportChat",
      JSON.stringify({ chatId: "chat-1", token: "visitor-token" }),
    );
    let agentJoined = false;
    supportApi.fetchSupportMessages.mockImplementation(async () =>
      agentJoined
        ? {
            chat: { id: "chat-1", status: "ACTIVE" },
            messages: [
              {
                id: 2,
                sender: "SYSTEM",
                body: "A support agent joined the chat.",
              },
              { id: 3, sender: "ADMIN", body: "Hello, how can I help?" },
            ],
          }
        : {
            chat: { id: "chat-1", status: "WAITING" },
            messages: [{ id: 1, sender: "USER", body: "I need help." }],
          },
    );

    renderWidget();
    fireEvent.click(screen.getByRole("button", { name: "Open assistant" }));
    await act(async () => {});
    expect(
      screen.getByText("Waiting for a support agent — you can keep browsing."),
    ).toBeInTheDocument();

    agentJoined = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(
      screen.getByText("You're chatting with WRHSE support."),
    ).toBeInTheDocument();
    expect(screen.getByText("Hello, how can I help?")).toBeInTheDocument();
    expect(supportApi.fetchSupportMessages).toHaveBeenCalledWith(
      "chat-1",
      "visitor-token",
      1,
    );
  });

  it("badges a closed chat when the first poll finds an agent reply", async () => {
    sessionStorage.setItem(
      "wrhse.supportChat",
      JSON.stringify({ chatId: "chat-2", token: "visitor-token" }),
    );
    supportApi.fetchSupportMessages.mockResolvedValue({
      chat: { id: "chat-2", status: "ACTIVE" },
      messages: [{ id: 7, sender: "ADMIN", body: "I'm here to help." }],
    });

    await act(async () => {
      renderWidget();
    });

    expect(
      screen.getByRole("button", {
        name: "Open assistant — new message from support",
      }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Open assistant — new message from support",
      }),
    );
    await act(async () => {});
    expect(screen.getByText("I'm here to help.")).toBeInTheDocument();
  });
});
