import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ConfirmDialog from "./ConfirmDialog";

describe("ConfirmDialog", () => {
  it("does not render while closed", () => {
    const { container } = render(
      <ConfirmDialog
        open={false}
        title="Delete product?"
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("keeps the dialog open and actions disabled while the request is busy", () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        busy
        title="Delete product?"
        onConfirm={onConfirm}
        onClose={onClose}
      >
        <span>Product details</span>
      </ConfirmDialog>,
    );

    expect(screen.getByText("Product details")).toBeVisible();
    const [cancel, confirm] = screen.getAllByRole("button");
    expect(cancel).toHaveAccessibleName("Cancel");
    expect(cancel).toBeDisabled();
    expect(confirm).toBeDisabled();
    fireEvent.click(cancel);
    fireEvent.click(confirm);
    expect(onClose).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
