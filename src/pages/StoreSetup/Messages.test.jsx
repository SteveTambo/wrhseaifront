import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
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

  it("hides the 'New message' button outside the merchant route", async () => {
    render(
      <Provider store={makeStore()}>
        <MemoryRouter initialEntries={["/messages"]}>
          <Messages />
        </MemoryRouter>
      </Provider>,
    );

    await screen.findAllByRole("img", { name: /urban revolt/i });
    expect(
      screen.queryByRole("button", { name: /message a buyer/i }),
    ).not.toBeInTheDocument();
  });

  it("lets a merchant start a conversation with a buyer by username", async () => {
    mocks.createMerchantConversationForUser.mockResolvedValue({
      id: "conversation-2",
      store: {
        id: "store-1",
        name: "Urban Revolt",
        logoUrl: "https://res.cloudinary.com/example/upload/v123/logo.png",
      },
      buyer: { id: "buyer-2", username: "newbuyer" },
      messages: [],
    });

    render(
      <Provider store={makeStore()}>
        <MemoryRouter initialEntries={["/account/store/messages"]}>
          <Messages />
        </MemoryRouter>
      </Provider>,
    );

    const newMessageBtn = await screen.findByRole("button", {
      name: /message a buyer/i,
    });
    fireEvent.click(newMessageBtn);

    const usernameInput = await screen.findByLabelText(/username/i);
    fireEvent.change(usernameInput, { target: { value: "newbuyer" } });
    fireEvent.click(
      screen.getByRole("button", { name: /start conversation/i }),
    );

    await waitFor(() =>
      expect(mocks.createMerchantConversationForUser).toHaveBeenCalledWith(
        "newbuyer",
      ),
    );
    expect(
      screen.queryByRole("button", { name: /message a buyer/i }),
    ).toBeInTheDocument();
  });

  it("opens a ?storeId= conversation once, without duplicating it, across page changes", async () => {
    const created = {
      id: "conversation-77",
      store: { id: "77", name: "New Shop" },
      buyer: { id: "merchant-1", username: "merchant" },
      updatedAt: "2025-01-02T00:00:00.000Z",
      messages: [],
    };
    // Listed on page 1 with a string store id, so the numeric lookup misses
    // it and the page falls back to the create endpoint.
    mocks.fetchMerchantConversations.mockImplementation(({ page }) =>
      Promise.resolve(
        page === 1
          ? {
              conversations: [{ ...created, lastMessage: null }],
              totalCount: 20,
            }
          : { conversations: [], totalCount: 20 },
      ),
    );
    mocks.createMerchantConversation.mockResolvedValue(created);

    render(
      <Provider store={makeStore()}>
        <MemoryRouter initialEntries={["/messages?storeId=77"]}>
          <Messages />
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() =>
      expect(
        screen.getAllByRole("button", {
          name: "Delete conversation with New Shop",
        }),
      ).toHaveLength(1),
    );
    expect(mocks.createMerchantConversation).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() =>
      expect(mocks.fetchMerchantConversations).toHaveBeenCalledWith({
        page: 2,
        pageSize: 10,
      }),
    );
    await screen.findByText("Page 2 of 2");
    expect(mocks.createMerchantConversation).toHaveBeenCalledTimes(1);
  });
});
