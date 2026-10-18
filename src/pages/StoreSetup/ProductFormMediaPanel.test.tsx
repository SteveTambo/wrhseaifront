import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ProductFormMediaPanel, {
  PHOTO_SKILL_URL,
} from "./ProductFormMediaPanel";

const renderPanel = (images: string[] = []) =>
  render(
    <ProductFormMediaPanel
      images={images}
      setImages={vi.fn()}
      setIsUploadingImage={vi.fn()}
    />,
  );

describe("ProductFormMediaPanel", () => {
  it("links to the photo styling guide in a new tab, without opener access", () => {
    renderPanel();
    const link = screen.getByRole("link", { name: "See how to make them" });
    expect(link).toHaveAttribute("href", PHOTO_SKILL_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("keeps the link once photos have been added", () => {
    renderPanel(["https://example.test/one.jpg"]);
    expect(
      screen.getByRole("link", { name: "See how to make them" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("No photos yet")).toBeNull();
  });

  it("points at the public skill repository", () => {
    expect(PHOTO_SKILL_URL).toBe(
      "https://github.com/SteveTambo/wrhseimageskill#readme",
    );
  });
});
