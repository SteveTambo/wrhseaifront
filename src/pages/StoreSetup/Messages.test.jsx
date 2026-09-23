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
          createdAt: "2025-01-01T10:30:00.000Z",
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
  it("renders a timestamp below each dated message", async () => {
    render(
      <Provider store={makeStore()}>
        <MemoryRouter>
          <Messages />
        </MemoryRouter>
      </Provider>,
    );

    const timestamp = await screen.findByText(
      /10:30|1:30|12:30|11:30|9:30|8:30|7:30|6:30|5:30|4:30|3:30|2:30/,
    );
    expect(timestamp.tagName).toBe("TIME");
    expect(timestamp).toHaveAttribute("datetime", "2025-01-01T10:30:00.000Z");
  });
});
