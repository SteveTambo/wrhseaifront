import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const uploadWidget = vi.hoisted(() => vi.fn());

vi.mock("../UploadWidget/UploadWidget", () => ({
  default: (props: { onUpload: (url: string) => void }) => {
    uploadWidget(props);
    return (
      <button type="button" onClick={() => props.onUpload("https://cdn/u.png")}>
        Upload image
      </button>
    );
  },
}));

async function loadImageField() {
  vi.resetModules();
  // Untyped JS, so TS reads every destructured prop as required.
  return /** @type {import("react").FC<any>} */ (await import("./ImageField"))
    .default;
}

afterEach(() => {
  uploadWidget.mockClear();
});

describe("ImageField", () => {
  it("shows the label, hint and a preview that can be removed", async () => {
    const ImageField = await loadImageField();
    const onChange = vi.fn();
    const { container } = render(
      <ImageField
        label="Logo"
        helperText="Square works best"
        value="https://cdn/logo.png"
        onChange={onChange}
        folder="stores"
      />,
    );
    expect(screen.getByText("Logo")).toBeInTheDocument();
    expect(screen.getByText("Square works best")).toBeInTheDocument();
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "https://cdn/logo.png",
    );

    fireEvent.click(screen.getByRole("button", { name: "Remove Logo" }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("passes typed URLs and uploads through onChange", async () => {
    const ImageField = await loadImageField();
    const onChange = vi.fn();
    render(
      <ImageField value="" onChange={onChange} folder="wrhse-categories" />,
    );

    expect(screen.queryByRole("img")).toBeNull();
    fireEvent.change(
      screen.getByPlaceholderText("Paste an image URL, or upload one"),
      { target: { value: "https://cdn/typed.png" } },
    );
    expect(onChange).toHaveBeenCalledWith("https://cdn/typed.png");

    fireEvent.click(screen.getByRole("button", { name: "Upload image" }));
    expect(onChange).toHaveBeenCalledWith("https://cdn/u.png");
    expect(uploadWidget).toHaveBeenCalledWith(
      expect.objectContaining({ purpose: "category" }),
    );
  });

  it("falls back to a generic remove label without a label", async () => {
    const ImageField = await loadImageField();
    render(<ImageField value="https://cdn/x.png" onChange={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: "Remove image" }),
    ).toBeInTheDocument();
  });

  it("does not offer uploads for an unrecognized folder", async () => {
    const ImageField = await loadImageField();
    render(
      <ImageField value="" onChange={vi.fn()} folder="untrusted-folder" />,
    );
    expect(screen.queryByRole("button", { name: "Upload image" })).toBeNull();
    expect(uploadWidget).not.toHaveBeenCalled();
  });
});
