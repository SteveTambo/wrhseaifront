// @ts-nocheck
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import PhotoCropper from "./PhotoCropper";

describe("PhotoCropper", () => {
  it("refuses a file that is not a supported image and offers no crop", () => {
    const onDone = vi.fn();
    render(
      <PhotoCropper
        file={new File(["x"], "a.gif", { type: "image/gif" })}
        onDone={onDone}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByText(/JPEG, PNG or WebP/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Use this crop" }),
    ).toBeDisabled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("refuses an original over 15 MB", () => {
    const big = new File(["x"], "a.jpg", { type: "image/jpeg" });
    Object.defineProperty(big, "size", { value: 16 * 1024 * 1024 });
    render(<PhotoCropper file={big} onDone={() => {}} onCancel={() => {}} />);
    expect(screen.getByText(/over 15 MB/)).toBeInTheDocument();
  });
});

describe("PhotoCropper and the Content-Security-Policy", () => {
  it("reads the chosen file as a data URL, never a blob: URL (older CSPs, and some still cached, forbade blob: images)", async () => {
    const createObjectURL = vi.spyOn(URL, "createObjectURL");
    const read = vi.spyOn(FileReader.prototype, "readAsDataURL");
    render(
      <PhotoCropper
        file={new File(["x"], "a.jpg", { type: "image/jpeg" })}
        onDone={() => {}}
        onCancel={() => {}}
      />,
    );
    await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    expect(createObjectURL).not.toHaveBeenCalled();
  });
});
