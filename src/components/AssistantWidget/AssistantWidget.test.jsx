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
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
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

const assistantApi = vi.hoisted(() => ({
  answerTodayMerchantMetric: vi.fn(),
  askAssistant: vi.fn(),
  askMerchantAssistant: vi.fn(),
}));
const storeApi = vi.hoisted(() => ({ fetchMySavedTenantApiKey: vi.fn() }));
const scanner = vi.hoisted(() => ({ supported: false }));

vi.mock("../../api/supportApi", () => supportApi);
vi.mock("../../api/storeApi", () => storeApi);
vi.mock("../../api/assistantApi", () => assistantApi);
vi.mock("../../hooks/useBackButton", () => ({ default: vi.fn() }));
// The fake scanner "reads" a ticket's verify URL when its button is tapped.
vi.mock("../TicketScanner/TicketScanner", async () => {
  const { createElement } = await import("react");
  return {
    /** @param {{ open: boolean, onDetected: (value: string) => void }} props */
    default: ({ open, onDetected }) =>
      open
        ? createElement(
            "button",
            {
              onClick: () =>
                onDetected(
                  "https://www.wrhse.top/verify/TKT-9?date=2026-10-10",
                ),
            },
            "Fake scan",
          )
        : null,
    isScanSupported: () => scanner.supported,
  };
});

/** @param {{ user?: object | null }} [options] */
function renderWidget({ user = null } = {}) {
  const store = configureStore({
    reducer: { auth: (state = { user }) => state },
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

describe("assistant and support conversations", () => {
  const question = () => screen.getByRole("textbox", { name: "Your question" });
  /** @param {string} text */
  const ask = (text) => {
    fireEvent.change(question(), { target: { value: text } });
    fireEvent.keyDown(question(), { key: "Enter" });
  };
  /** @param {{ user?: object | null }} [options] */
  const openWidget = async (options) => {
    renderWidget(options);
    fireEvent.click(screen.getByRole("button", { name: "Open assistant" }));
    return screen.findByRole("dialog");
  };

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    scanner.supported = false;
    supportApi.fetchSupportAvailability.mockResolvedValue(false);
    supportApi.fetchSupportMessages.mockResolvedValue({
      chat: { id: "chat-9", status: "WAITING" },
      messages: [],
    });
    supportApi.newSupportToken.mockReturnValue("visitor-token-1");
    storeApi.fetchMySavedTenantApiKey.mockRejectedValue(
      new Error("not a merchant"),
    );
    assistantApi.answerTodayMerchantMetric.mockResolvedValue(null);
  });

  it("answers a buyer's question with product links", async () => {
    assistantApi.askAssistant.mockResolvedValue({
      reply: "Here are some bandanas.",
      products: [{ id: 5, title: "Bandana", price: 12.5 }],
    });
    await openWidget();

    ask("I am looking for bandanas");

    expect(
      await screen.findByText("Here are some bandanas."),
    ).toBeInTheDocument();
    expect(assistantApi.askAssistant).toHaveBeenCalledWith(
      "I am looking for bandanas",
      [
        {
          role: "assistant",
          content:
            "Hey! I'm the WRHSE assistant. Ask me about payments, wallets, shipping, or returns.",
        },
      ],
    );
    expect(
      screen.getByRole("link", { name: "Bandana — $12.50" }),
    ).toHaveAttribute("href", "/product/5");
  });

  it("sends earlier questions as context for follow-ups", async () => {
    assistantApi.askAssistant.mockResolvedValue({ reply: "Sure." });
    await openWidget();

    ask("Do you ship to Kenya?");
    await screen.findByText("Sure.");
    ask("How long does it take?");

    await waitFor(() =>
      expect(assistantApi.askAssistant).toHaveBeenCalledTimes(2),
    );
    expect(assistantApi.askAssistant).toHaveBeenLastCalledWith(
      "How long does it take?",
      [
        {
          role: "assistant",
          content:
            "Hey! I'm the WRHSE assistant. Ask me about payments, wallets, shipping, or returns.",
        },
        { role: "user", content: "Do you ship to Kenya?" },
        { role: "assistant", content: "Sure." },
      ],
    );
  });

  it("shows the API's message, or a fallback, when the assistant fails", async () => {
    assistantApi.askAssistant
      .mockRejectedValueOnce({
        response: { data: { message: "Too many questions." } },
      })
      .mockRejectedValueOnce(new Error("offline"));
    await openWidget();

    ask("hello");
    expect(await screen.findByText("Too many questions.")).toBeInTheDocument();
    ask("hello again");
    expect(
      await screen.findByText(
        "Couldn't reach the assistant. Try again shortly.",
      ),
    ).toBeInTheDocument();
  });

  it("switches signed-in merchants to the store assistant", async () => {
    storeApi.fetchMySavedTenantApiKey.mockResolvedValue({ hasKey: true });
    assistantApi.askMerchantAssistant.mockResolvedValue({
      reply: "Your best seller is Bandana.",
    });
    await openWidget({ user: { id: 1 } });

    expect(
      await screen.findByText(/Scan or paste a ticket or order code/),
    ).toBeInTheDocument();
    expect(question()).toHaveAttribute("placeholder", "Ask about your store…");

    ask("best product");
    expect(
      await screen.findByText("Your best seller is Bandana."),
    ).toBeInTheDocument();
    expect(assistantApi.askAssistant).not.toHaveBeenCalled();
  });

  it("routes today's store metrics through the tenant-scoped assistant", async () => {
    storeApi.fetchMySavedTenantApiKey.mockResolvedValue({ hasKey: true });
    assistantApi.askMerchantAssistant.mockResolvedValue({
      reply: "3 orders today.",
    });
    await openWidget({ user: { id: 1 } });
    await screen.findByText(/Scan or paste a ticket/);

    ask("how many orders today");

    expect(await screen.findByText("3 orders today.")).toBeInTheDocument();
    expect(assistantApi.askMerchantAssistant).toHaveBeenCalledWith(
      "how many orders today",
      [
        {
          role: "assistant",
          content: expect.stringContaining("how many orders today"),
        },
      ],
    );
  });

  it("keeps signed-in non-merchants on the buyer assistant", async () => {
    await openWidget({ user: { id: 2 } });
    await waitFor(() =>
      expect(storeApi.fetchMySavedTenantApiKey).toHaveBeenCalled(),
    );
    expect(screen.getByText(/I'm the WRHSE assistant/)).toBeInTheDocument();
    expect(question()).toHaveAttribute("placeholder", "Ask a question…");
  });

  it("turns a scanned ticket into a status question", async () => {
    scanner.supported = true;
    storeApi.fetchMySavedTenantApiKey.mockResolvedValue({ hasKey: true });
    assistantApi.askMerchantAssistant.mockResolvedValue({
      reply: "TKT-9 has not been used.",
    });
    await openWidget({ user: { id: 1 } });

    fireEvent.click(
      await screen.findByRole("button", { name: "Scan a ticket" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Fake scan" }));

    expect(
      await screen.findByText("TKT-9 has not been used."),
    ).toBeInTheDocument();
    expect(assistantApi.askMerchantAssistant).toHaveBeenCalledWith(
      "Has ticket TKT-9 been used?",
      [
        {
          role: "assistant",
          content: expect.stringContaining("how many orders today"),
        },
      ],
    );
  });

  it("starts a live chat and remembers it for a reload", async () => {
    supportApi.fetchSupportAvailability.mockResolvedValue(true);
    supportApi.startSupportChat.mockResolvedValue({
      chat: { id: "chat-9", status: "WAITING" },
      token: "visitor-token-1",
      messages: [{ id: 1, sender: "USER", body: "My order is late" }],
    });
    await openWidget();

    fireEvent.click(
      await screen.findByRole("button", { name: /talk to a person/i }),
    );
    const message = screen.getByRole("textbox", { name: "Your message" });
    fireEvent.change(message, { target: { value: "My order is late" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("My order is late")).toBeInTheDocument();
    expect(supportApi.startSupportChat).toHaveBeenCalledWith(
      "My order is late",
      "visitor-token-1",
    );
    expect(
      screen.getByText("Waiting for a support agent — you can keep browsing."),
    ).toBeInTheDocument();
    expect(
      JSON.parse(sessionStorage.getItem("wrhse.supportChat") ?? "null"),
    ).toEqual({
      chatId: "chat-9",
      token: "visitor-token-1",
      accountId: "guest",
    });
  });

  it("restores the draft after a failed start and retries with the same key", async () => {
    supportApi.fetchSupportAvailability.mockResolvedValue(true);
    supportApi.startSupportChat.mockRejectedValue(new Error("offline"));
    await openWidget();

    fireEvent.click(
      await screen.findByRole("button", { name: /talk to a person/i }),
    );
    const message = screen.getByRole("textbox", { name: "Your message" });
    fireEvent.change(message, { target: { value: "Help please" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(
      await screen.findByText("Couldn't reach support. Try again shortly."),
    ).toBeInTheDocument();
    expect(message).toHaveValue("Help please");

    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() =>
      expect(supportApi.startSupportChat).toHaveBeenCalledTimes(2),
    );
    expect(supportApi.newSupportToken).toHaveBeenCalledTimes(1);
    expect(supportApi.startSupportChat.mock.calls[1]).toEqual([
      "Help please",
      "visitor-token-1",
    ]);
  });

  it("goes back to the assistant from the support composer", async () => {
    supportApi.fetchSupportAvailability.mockResolvedValue(true);
    await openWidget();

    fireEvent.click(
      await screen.findByRole("button", { name: /talk to a person/i }),
    );
    expect(
      screen.getByRole("dialog", { name: "WRHSE support chat" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(
      screen.getByRole("dialog", { name: "WRHSE assistant" }),
    ).toBeInTheDocument();
  });

  describe("in an open chat", () => {
    beforeEach(() => {
      sessionStorage.setItem(
        "wrhse.supportChat",
        JSON.stringify({ chatId: "chat-9", token: "visitor-token-1" }),
      );
    });

    it("sends a message to support", async () => {
      supportApi.sendSupportMessage.mockResolvedValue({
        id: 4,
        sender: "USER",
        body: "Any update?",
      });
      await openWidget();

      const message = screen.getByRole("textbox", { name: "Your message" });
      fireEvent.change(message, { target: { value: "Any update?" } });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));

      expect(await screen.findByText("Any update?")).toBeInTheDocument();
      expect(supportApi.sendSupportMessage).toHaveBeenCalledWith(
        "chat-9",
        "visitor-token-1",
        "Any update?",
        expect.any(String),
      );
    });

    it("falls back to the assistant when sending to a deleted chat", async () => {
      supportApi.sendSupportMessage.mockRejectedValue({
        response: { status: 404 },
      });
      await openWidget();

      fireEvent.change(screen.getByRole("textbox", { name: "Your message" }), {
        target: { value: "Hello?" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));

      expect(
        await screen.findByText("This chat has ended, and it's been deleted."),
      ).toBeInTheDocument();
      expect(sessionStorage.getItem("wrhse.supportChat")).toBeNull();
    });

    it("asks for confirmation, then ends and deletes the chat", async () => {
      supportApi.endSupportChat.mockResolvedValue(undefined);
      await openWidget();

      fireEvent.click(screen.getByRole("button", { name: "End chat" }));
      expect(supportApi.endSupportChat).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "End & delete?" }));

      expect(
        await screen.findByText(
          "Chat ended. The conversation has been deleted.",
        ),
      ).toBeInTheDocument();
      expect(supportApi.endSupportChat).toHaveBeenCalledWith(
        "chat-9",
        "visitor-token-1",
      );
      expect(sessionStorage.getItem("wrhse.supportChat")).toBeNull();
    });

    it("keeps the chat when ending fails", async () => {
      supportApi.endSupportChat.mockRejectedValue(new Error("offline"));
      await openWidget();

      fireEvent.click(screen.getByRole("button", { name: "End chat" }));
      fireEvent.click(screen.getByRole("button", { name: "End & delete?" }));

      expect(
        await screen.findByText("Couldn't end the chat. Try again."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "End chat" }),
      ).toBeInTheDocument();
    });

    it("tells the visitor when support closed the chat", async () => {
      supportApi.fetchSupportMessages.mockRejectedValue({
        response: { status: 404 },
      });
      await openWidget();

      expect(
        await screen.findByText(
          "Support closed this chat, and it's been deleted.",
        ),
      ).toBeInTheDocument();
      expect(sessionStorage.getItem("wrhse.supportChat")).toBeNull();
    });
  });
});
