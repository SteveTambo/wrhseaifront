import React from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import AssistantWidget from "./AssistantWidget";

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
  askAssistant: vi.fn(),
  askMerchantAssistant: vi.fn(),
}));
const storeApi = vi.hoisted(() => ({ fetchMySavedTenantApiKey: vi.fn() }));
const agentChatApi = vi.hoisted(() => ({
  fetchMerchantAgentChatPresence: vi.fn(),
  startMerchantAgentChat: vi.fn(),
  fetchMerchantAgentChatMessages: vi.fn(),
  sendMerchantAgentChatMessage: vi.fn(),
  endMerchantAgentChat: vi.fn(),
}));
const scanner = vi.hoisted(() => ({ supported: false }));

vi.mock("../../api/supportApi", () => supportApi);
vi.mock("../../api/storeApi", () => storeApi);
vi.mock("../../api/assistantApi", () => assistantApi);
vi.mock("../../api/merchantAgentChatApi", () => agentChatApi);
vi.mock("../../hooks/useBackButton", () => ({ default: vi.fn() }));
vi.mock("../TicketScanner/TicketScanner", async () => {
  const { createElement } = await import("react");
  return {
    default: ({
      open,
      onDetected,
    }: {
      open: boolean;
      onDetected: (value: string) => void;
    }) =>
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

function renderWidget({ user = null }: { user?: object | null } = {}) {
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

const question = () => screen.getByRole("textbox", { name: "Your question" });
const ask = (text: string) => {
  fireEvent.change(question(), { target: { value: text } });
  fireEvent.keyDown(question(), { key: "Enter" });
};
const openWidget = async (options?: { user?: object | null }) => {
  renderWidget(options);
  fireEvent.click(screen.getByRole("button", { name: "Open assistant" }));
  return screen.findByRole("dialog");
};

describe("buyer and merchant assistant conversations", () => {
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
    agentChatApi.fetchMerchantAgentChatPresence.mockResolvedValue({
      enabled: true,
      eligible: false,
      online: false,
      lastSeenAt: null,
    });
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
      screen.getByRole("link", { name: "Bandana · $12.50" }),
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
});

describe("merchant store assistant and local agent lane", () => {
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
    agentChatApi.fetchMerchantAgentChatPresence.mockResolvedValue({
      enabled: true,
      eligible: false,
      online: false,
      lastSeenAt: null,
    });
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

  it("keeps merchant-ask until the merchant explicitly opens the agent lane", async () => {
    storeApi.fetchMySavedTenantApiKey.mockResolvedValue({ hasKey: true });
    agentChatApi.fetchMerchantAgentChatPresence.mockResolvedValue({
      enabled: true,
      eligible: true,
      online: true,
      lastSeenAt: new Date().toISOString(),
    });
    assistantApi.askMerchantAssistant.mockResolvedValue({
      reply: "3 orders today.",
    });
    agentChatApi.startMerchantAgentChat.mockResolvedValue({
      chat: { id: "agent-1", status: "OPEN" },
      messages: [],
      workerOnline: true,
      jobs: [],
    });
    agentChatApi.sendMerchantAgentChatMessage.mockResolvedValue({
      id: 1,
      sender: "USER",
      body: "publish the hoodie draft",
      createdAt: new Date().toISOString(),
      jobId: "job-1",
    });
    agentChatApi.fetchMerchantAgentChatMessages.mockResolvedValue({
      chat: { id: "agent-1", status: "OPEN" },
      messages: [],
      workerOnline: true,
      jobs: [],
    });
    await openWidget({ user: { id: 1 } });
    await screen.findByText(/Scan or paste a ticket/);
    ask("how many orders today");
    expect(await screen.findByText("3 orders today.")).toBeInTheDocument();
    expect(agentChatApi.sendMerchantAgentChatMessage).not.toHaveBeenCalled();

    fireEvent.click(
      await screen.findByRole("button", { name: /talk to my agent/i }),
    );
    const agentBox = screen.getByRole("textbox", { name: "Your message" });
    fireEvent.change(agentBox, {
      target: { value: "publish the hoodie draft" },
    });
    fireEvent.keyDown(agentBox, { key: "Enter" });
    expect(
      await screen.findByText("publish the hoodie draft"),
    ).toBeInTheDocument();
    expect(agentChatApi.startMerchantAgentChat).toHaveBeenCalled();
    expect(agentChatApi.sendMerchantAgentChatMessage).toHaveBeenCalledWith(
      "agent-1",
      "publish the hoodie draft",
      expect.any(String),
    );
    expect(assistantApi.askMerchantAssistant).toHaveBeenCalledTimes(1);
  });
});
