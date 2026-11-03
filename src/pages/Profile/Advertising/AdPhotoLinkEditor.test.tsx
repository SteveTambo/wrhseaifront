import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdPhotoLinkEditor from "./AdPhotoLinkEditor";

const mocks = vi.hoisted(() => ({
  updateAdPhotoLink: vi.fn(),
}));

vi.mock("../../../api/advertisingApi", () => ({
  updateAdPhotoLink: mocks.updateAdPhotoLink,
}));

describe("AdPhotoLinkEditor", () => {
  beforeEach(() => {
    mocks.updateAdPhotoLink.mockReset();
    mocks.updateAdPhotoLink.mockResolvedValue({});
  });

  it("updates the destination link and confirms the save", async () => {
    const onSaved = vi.fn();
    render(
      <AdPhotoLinkEditor
        submissionId="s1"
        photoId="p1"
        photoPosition={1}
        link={null}
        onSaved={onSaved}
      />,
    );

    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Photo 1 destination link (optional)",
      }),
      { target: { value: "https://shop.example/collection" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save link" }));

    await waitFor(() =>
      expect(mocks.updateAdPhotoLink).toHaveBeenCalledWith(
        "s1",
        "p1",
        "https://shop.example/collection",
      ),
    );
    expect(onSaved).toHaveBeenCalledOnce();
    expect(await screen.findByText("Link saved.")).toBeInTheDocument();
  });
});
