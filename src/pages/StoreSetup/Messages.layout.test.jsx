import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import Messages from "./Messages";

const mocks = vi.hoisted(() => ({
  fetchMerchantConversations: vi.fn(),
  createMerchantConversation: vi.fn(),
  createMerchantConversationForUser: vi.fn(),
  fetchMerchantConversation: vi.fn(),
  deleteMerchantConversation: vi.fn(),
  sendMerchantMessage: vi.fn(),
  markMerchantConversationRead: vi.fn(),
}));
vi.mock("../../api/merchantMessageApi", () => mocks);

const store = () =>
  configureStore({
    reducer: {
      auth: (state = { user: { id: "merchant-1", username: "merchant" } }) =>
        state,
    },
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchMerchantConversations.mockResolvedValue({
    conversations: [
      {
        id: "conversation-1",
        store: { id: "store-1", name: "Urban Revolt", logoUrl: null },
        buyer: { id: "buyer-1", username: "stevetambo" },
        lastMessage: { text: "Hi there" },
        updatedAt: "2025-01-01T00:00:00.000Z",
      },
    ],
    totalCount: 1,
  });
  mocks.fetchMerchantConversation.mockResolvedValue({
    id: "conversation-1",
    store: { id: "store-1", name: "Urban Revolt", logoUrl: null },
    buyer: { id: "buyer-1", username: "stevetambo" },
    messages: [],
  });
});

// The inbox is capped and centred by CSS (Messages.scss); what the page owns is
// the modifier that adds the standalone page's gutters.
describe("Messages layout hooks", () => {
  /** @param {string} path */
  const renderAt = (path) =>
    render(
      <Provider store={store()}>
        <MemoryRouter initialEntries={[path]}>
          <Messages />
        </MemoryRouter>
      </Provider>,
    );

  it("marks the standalone /messages page, in its loading state too", async () => {
    const { container } = renderAt("/messages");
    expect(container.querySelector(".merchantMessages--page")).not.toBeNull();
    await screen.findAllByText(/urban revolt/i);
    expect(container.querySelector(".merchantMessages--page")).not.toBeNull();
  });

  it("leaves the merchant dashboard's own layout alone", async () => {
    const { container } = renderAt("/account/store/messages");
    await screen.findAllByText(/urban revolt/i);
    expect(container.querySelector(".merchantMessages--inbox")).not.toBeNull();
    expect(container.querySelector(".merchantMessages--page")).toBeNull();
  });
});
