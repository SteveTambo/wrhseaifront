import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import MessageThread from "./MessageThread";

const selected = {
  id: "conversation-1",
  store: { id: "store-1", name: "Urban Revolt" },
  buyer: { id: "buyer-1", username: "amina" },
  hasOlderMessages: true,
  messages: [
    {
      id: "message-1",
      senderId: "buyer-1",
      text: "See you Friday",
      createdAt: "2026-10-15T10:30:00.000Z",
    },
  ],
};

function renderThread(overrides = {}) {
  const defaults = {
    opening: false,
    selected,
    currentUser: { id: "merchant-1" },
    loadEarlierMessages: vi.fn(),
    formatMessageTimestamp: () => "10:30 AM",
    sending: false,
    messagesEndRef: { current: null },
    handleSubmit: vi.fn(),
    draft: "",
    setDraft: vi.fn(),
    draftsRef: { current: new Map() },
  };
  return render(<MessageThread {...defaults} {...overrides} />);
}

describe("MessageThread", () => {
  it("shows the opening and no-selection states", () => {
    const { rerender } = renderThread({ opening: true });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Opening conversation",
    );

    rerender(
      <MessageThread
        opening={false}
        selected={null}
        currentUser={null}
        loadEarlierMessages={vi.fn()}
        formatMessageTimestamp={() => ""}
        sending={false}
        messagesEndRef={{ current: null }}
        handleSubmit={vi.fn()}
        draft=""
        setDraft={vi.fn()}
        draftsRef={{ current: new Map() }}
      />,
    );
    expect(screen.getByText("Select a conversation")).toBeInTheDocument();
  });

  it("shows messages, loads older messages and preserves the selected draft", () => {
    const loadEarlierMessages = vi.fn();
    const setDraft = vi.fn();
    const draftsRef = { current: new Map() };
    renderThread({ loadEarlierMessages, setDraft, draftsRef });

    expect(screen.getByText("See you Friday")).toBeInTheDocument();
    expect(screen.getByRole("time")).toHaveAttribute(
      "datetime",
      "2026-10-15T10:30:00.000Z",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Load earlier messages" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Message" }), {
      target: { value: "I will be there" },
    });

    expect(loadEarlierMessages).toHaveBeenCalledOnce();
    expect(setDraft).toHaveBeenCalledWith("I will be there");
    expect(draftsRef.current.get("conversation-1")).toBe("I will be there");
  });

  it("disables submission while a message is sending", () => {
    renderThread({ sending: true, draft: "Hello" });
    expect(
      screen.getByRole("button", { name: "Sending message" }),
    ).toBeDisabled();
    expect(screen.getByText("Sending...")).toBeInTheDocument();
  });
});
