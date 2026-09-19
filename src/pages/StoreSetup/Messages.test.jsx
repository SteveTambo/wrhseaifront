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
  fetchMerchantConversation: vi.fn(),
  deleteMerchantConversation: vi.fn(),
  sendMerchantMessage: vi.fn(),
}));

vi.mock("../../api/merchantMessageApi", () => mocks);

const makeStore = () =>
  configureStore({
    reducer: {
      auth: (state = { user: { id: "merchant-1", username: "merchant" } }) =>
        state,
    },
  });

describe("Messages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchMerchantConversations.mockResolvedValue({
      conversations: [
        {
          id: "conversation-1",
          store: {
            id: "store-1",
            name: "Urban Revolt",
            logoUrl: "https://res.cloudinary.com/example/upload/v123/logo.png",
          },
          buyer: {
            id: "buyer-1",
            username: "stevetambo",
          },
          lastMessage: { text: "Hi there" },
          updatedAt: "2025-01-01T00:00:00.000Z",
        },
      ],
      totalCount: 1,
    });
    mocks.fetchMerchantConversation.mockResolvedValue({
      id: "conversation-1",
      store: {
        id: "store-1",
        name: "Urban Revolt",
        logoUrl: "https://res.cloudinary.com/example/upload/v123/logo.png",
      },
      buyer: {
        id: "buyer-1",
        username: "stevetambo",
      },
      messages: [
        {
          id: "message-1",
          senderId: "buyer-1",
          text: "Hi there",
        },
      ],
    });
  });

  it("renders the store avatar for the selected conversation", async () => {
    render(
      <Provider store={makeStore()}>
        <MemoryRouter>
          <Messages />
        </MemoryRouter>
      </Provider>,
    );

    const avatars = await screen.findAllByRole("img", {
      name: /urban revolt/i,
    });

    expect(avatars.length).toBeGreaterThan(0);
    expect(avatars[0]).toHaveAttribute(
      "src",
      expect.stringContaining("res.cloudinary.com"),
    );
  });
});
