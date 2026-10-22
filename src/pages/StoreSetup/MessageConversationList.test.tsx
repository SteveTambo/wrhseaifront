import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import MessageConversationList from "./MessageConversationList";

const conversation = {
  id: "conversation-1",
  store: { id: "store-1", name: "Urban Revolt" },
  buyer: { id: "buyer-1", username: "amina" },
  lastMessage: { text: "See you Friday" },
};

function renderList(props = {}) {
  const defaults = {
    conversations: [conversation],
    selected: null,
    currentUser: { id: "merchant-1" },
    selectConversation: vi.fn(),
    setPendingDelete: vi.fn(),
    totalPages: 1,
    page: 1,
    setPage: vi.fn(),
  };
  return render(<MessageConversationList {...defaults} {...props} />);
}

describe("MessageConversationList", () => {
  it("shows an empty state when there are no conversations", () => {
    renderList({ conversations: [] });
    expect(screen.getByText("No conversations yet")).toBeInTheDocument();
  });

  it("selects a conversation and exposes deletion by its other participant", () => {
    const selectConversation = vi.fn();
    const setPendingDelete = vi.fn();
    renderList({ selectConversation, setPendingDelete });

    fireEvent.click(screen.getByRole("button", { name: /See you Friday/ }));
    fireEvent.click(
      screen.getByRole("button", { name: "Delete conversation with amina" }),
    );

    expect(selectConversation).toHaveBeenCalledWith(conversation);
    expect(setPendingDelete).toHaveBeenCalledWith(conversation);
    expect(screen.getByText("See you Friday")).toBeInTheDocument();
  });

  it("changes pages and disables navigation at the ends", () => {
    const setPage = vi.fn();
    renderList({ totalPages: 3, page: 2, setPage });

    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(setPage).toHaveBeenNthCalledWith(1, expect.any(Function));
    expect(setPage).toHaveBeenNthCalledWith(2, expect.any(Function));
  });
});
