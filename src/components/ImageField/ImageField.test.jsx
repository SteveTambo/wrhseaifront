import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const env = vi.hoisted(() => ({ preset: "unsigned-preset" }));
const uploadWidget = vi.hoisted(() => vi.fn());

vi.mock("../../config", () => ({
  config: {
    cloudinaryCloudName: "demo-cloud",
    get cloudinaryUploadPreset() {
      return env.preset;
    },
  },
}));
vi.mock("../UploadWidget/UploadWidget", () => ({
  default: (/** @type {any} */ props) => {
    uploadWidget(props);
    return (
      <button type="button" onClick={() => props.onUpload("https://cdn/u.png")}>
        Upload image
      </button>
    );
  },
}));

/** @param {string} preset */
async function loadImageField(preset) {
  env.preset = preset;
  vi.resetModules();
  // Untyped JS, so TS reads every destructured prop as required.
  return /** @type {import("react").FC<any>} */ (
    (await import("./ImageField")).default
  );
}

afterEach(() => {
  uploadWidget.mockClear();
});

describe("ImageField", () => {
  it("shows the label, hint and a preview that can be removed", async () => {
    const ImageField = await loadImageField("unsigned-preset");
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
    const ImageField = await loadImageField("unsigned-preset");
    const onChange = vi.fn();
    render(<ImageField value="" onChange={onChange} folder="categories" />);

    expect(screen.queryByRole("img")).toBeNull();
    fireEvent.change(
      screen.getByPlaceholderText("Paste an image URL, or upload one"),
      { target: { value: "https://cdn/typed.png" } },
    );
    expect(onChange).toHaveBeenCalledWith("https://cdn/typed.png");

    fireEvent.click(screen.getByRole("button", { name: "Upload image" }));
    expect(onChange).toHaveBeenCalledWith("https://cdn/u.png");
    expect(uploadWidget).toHaveBeenCalledWith(
      expect.objectContaining({
        uwConfig: {
          multiple: false,
          cloudName: "demo-cloud",
          uploadPreset: "unsigned-preset",
          folder: "categories",
          clientAllowedFormats: ["image"],
        },
      }),
    );
  });

  it("falls back to a generic remove label without a label", async () => {
    const ImageField = await loadImageField("unsigned-preset");
    render(<ImageField value="https://cdn/x.png" onChange={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: "Remove image" }),
    ).toBeInTheDocument();
  });

  it("hides the uploader when no upload preset is configured", async () => {
    const ImageField = await loadImageField("");
    render(<ImageField value="" onChange={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Upload image" })).toBeNull();
    expect(uploadWidget).not.toHaveBeenCalled();
  });
});
