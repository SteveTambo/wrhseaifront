import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import CustomerWorkspace from "./CustomerWorkspace";

const mocks = vi.hoisted(() => ({
  translate: (key: string) => key,
}));

vi.mock("../../i18n", () => ({
  useTranslation: () => ({ t: mocks.translate }),
}));

vi.mock("../../i18n/lazy", () => ({ default: {} }));
vi.mock("react-redux", () => ({
  useSelector: () => ({ accountMode: "CONSUMER" }),
}));

it("collapses and expands the workspace navigation accessibly", () => {
  const { container } = render(
    <MemoryRouter>
      <CustomerWorkspace />
    </MemoryRouter>,
  );

  const sidebar = container.querySelector(".customerWorkspaceSidebar");
  const collapseButton = screen.getByRole("button", {
    name: "pagesText.merchantSidebar.collapseNavigation",
  });

  expect(collapseButton).toHaveAttribute("aria-expanded", "true");
  expect(
    screen.getByRole("link", { name: "customerWorkspace.whatsNewTab" }),
  ).toHaveAttribute("href", "/account/customer/whats-new");

  fireEvent.click(collapseButton);

  expect(sidebar).toHaveClass("isCollapsed");
  expect(
    screen.getByRole("button", {
      name: "pagesText.merchantSidebar.expandNavigation",
    }),
  ).toHaveAttribute("aria-expanded", "false");
});
