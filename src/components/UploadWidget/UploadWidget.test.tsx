import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import UploadWidget from "./UploadWidget";

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
}));
vi.mock("../../api/imageUpload", () => ({
  uploadMerchantImage: mocks.upload,
}));

describe("UploadWidget", () => {
  it("uploads a selected file through the authenticated API and reports lifecycle", async () => {
    mocks.upload.mockResolvedValue(
      "https://res.cloudinary.com/demo/image/upload/item.png",
    );
    const onUpload = vi.fn();
    const onUploadStateChange = vi.fn();
    render(
      <UploadWidget
        purpose="product"
        onUpload={onUpload}
        onUploadStateChange={onUploadStateChange}
      />,
    );
    const file = new File(["image"], "item.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Choose image"), {
      target: { files: [file] },
    });

    await waitFor(() =>
      expect(onUpload).toHaveBeenCalledWith(
        "https://res.cloudinary.com/demo/image/upload/item.png",
      ),
    );
    expect(mocks.upload).toHaveBeenCalledWith(file, "product");
    expect(onUploadStateChange).toHaveBeenNthCalledWith(1, true);
    expect(onUploadStateChange).toHaveBeenLastCalledWith(false);
  });

  it("shows a safe failure message and restores the control", async () => {
    mocks.upload.mockRejectedValue(new Error("Please sign in."));
    render(<UploadWidget purpose="store_logo" onUpload={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Choose image"), {
      target: {
        files: [new File(["image"], "logo.png", { type: "image/png" })],
      },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Please sign in.",
    );
    expect(screen.getByRole("button", { name: "Upload image" })).toBeEnabled();
  });
});
