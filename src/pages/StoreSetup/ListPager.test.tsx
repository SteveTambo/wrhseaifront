import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ListPager from "./ListPager";

describe("ListPager", () => {
  it("shows just the count, and no page controls, when it all fits on one page", () => {
    render(
      <ListPager
        page={1}
        pageSize={10}
        totalCount={6}
        noun="ticket"
        onChange={() => {}}
      />,
    );
    expect(screen.getByText("6 tickets")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("says which slice is showing once there's more than one page", () => {
    render(
      <ListPager
        page={2}
        pageSize={10}
        totalCount={34}
        noun="ticket"
        onChange={() => {}}
      />,
    );
    expect(
      screen.getByText("Showing 11 to 20 of 34 tickets"),
    ).toBeInTheDocument();
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });

  it("ends the last page's range at the total, not a full page", () => {
    render(
      <ListPager
        page={4}
        pageSize={10}
        totalCount={34}
        noun="order"
        onChange={() => {}}
      />,
    );
    expect(
      screen.getByText("Showing 31 to 34 of 34 orders"),
    ).toBeInTheDocument();
  });

  it("uses the singular for one", () => {
    render(
      <ListPager
        page={1}
        pageSize={10}
        totalCount={1}
        noun="order"
        onChange={() => {}}
      />,
    );
    expect(screen.getByText("1 order")).toBeInTheDocument();
  });

  it("renders nothing for an empty list", () => {
    const { container } = render(
      <ListPager
        page={1}
        pageSize={10}
        totalCount={0}
        noun="order"
        onChange={() => {}}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("reports the page picked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ListPager
        page={1}
        pageSize={10}
        totalCount={34}
        noun="ticket"
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole("button", { name: /page 3/i }));
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it("can keep the current scroll position when changing pages", async () => {
    const user = userEvent.setup();
    const scrollIntoView = vi.fn();
    render(
      <>
        <div data-testid="list" />
        <ListPager
          page={1}
          pageSize={10}
          totalCount={34}
          noun="ticket"
          onChange={() => {}}
          scrollOnChange={false}
        />
      </>,
    );
    screen.getByTestId("list").scrollIntoView = scrollIntoView;

    await user.click(screen.getByRole("button", { name: /page 2/i }));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
