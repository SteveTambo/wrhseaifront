import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import useProductDraft from "./useProductDraft";

function ProductPaymentDraftHarness() {
  const [draft, dispatch] = useProductDraft();
  return (
    <>
      <output aria-label="Accepted currencies">
        {draft.acceptedPaymentMethods.join(",")}
      </output>
      <button
        onClick={() =>
          dispatch({
            type: "toggle-id",
            field: "acceptedPaymentMethods",
            value: "HBX",
            checked: true,
          })
        }
      >
        Add HBX
      </button>
      <button
        onClick={() =>
          dispatch({
            type: "toggle-id",
            field: "acceptedPaymentMethods",
            value: "HBX",
            checked: false,
          })
        }
      >
        Remove HBX
      </button>
    </>
  );
}

describe("product draft payment currencies", () => {
  it("adds and removes a payment currency without changing the defaults", async () => {
    const user = userEvent.setup();
    render(<ProductPaymentDraftHarness />);

    expect(screen.getByLabelText("Accepted currencies")).toHaveTextContent(
      "USDC",
    );
    await user.click(screen.getByRole("button", { name: "Add HBX" }));
    expect(screen.getByLabelText("Accepted currencies")).toHaveTextContent(
      "USDC,HBX",
    );
    await user.click(screen.getByRole("button", { name: "Remove HBX" }));
    expect(screen.getByLabelText("Accepted currencies")).toHaveTextContent(
      "USDC",
    );
  });
});
