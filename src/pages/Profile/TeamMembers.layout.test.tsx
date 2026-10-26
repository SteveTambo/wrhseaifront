import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { resolve } from "node:path";
import { compile } from "sass";
import TeamMemberRows from "./TeamMemberRows";
import TeamMembersList from "./TeamMembersList";

const members = [
  {
    id: "1",
    userId: "11",
    username: "Bryvvn",
    email: "bryvvn@gmail.com",
    createdAt: "2026-10-01T00:00:00.000Z",
  },
  {
    id: "2",
    userId: "12",
    username: "amina_k",
    email: "amina.kamau@example.com",
    createdAt: "2026-10-02T00:00:00.000Z",
  },
];
const handlers = {
  removingId: null,
  teamFetching: false,
  handleRemoveTeamMember: vi.fn(),
};

const css = compile(resolve("src/pages/Profile/Profile.scss")).css;
// Every declaration block the stylesheet gives one selector, joined.
const rule = (selector: string) =>
  [...css.matchAll(new RegExp(selector + String.raw`\s*\{([^}]*)\}`, "g"))]
    .map((match) => match[1])
    .join("\n");

describe("Team member rows", () => {
  it("gives every member the same plain ink avatar, not a random gradient", () => {
    render(<TeamMemberRows teamMembers={members} {...handlers} />);

    for (const initials of ["BR", "AK"]) {
      expect(screen.getByText(initials)).toHaveClass("teamMemberAvatar");
    }
    const avatar = rule(String.raw`\.teamMemberAvatar`);
    expect(avatar).toMatch(/background:\s*var\(--color-ink\)/);
    expect(avatar).not.toMatch(/gradient|box-shadow/);
  });

  it("keeps Remove a compact action beside the person, not a full-width bar", () => {
    const { container } = render(
      <TeamMemberRows teamMembers={members} {...handlers} />,
    );

    expect(container.querySelector(".teamMemberRow")).not.toBeNull();
    expect(screen.getAllByRole("button", { name: "Remove" })[0]).toHaveClass(
      "teamMemberRemove",
    );
    expect(rule(String.raw`\.teamMemberRemove`)).not.toMatch(/width:\s*100%/);
    // The wrapper no longer stretches either.
    expect(rule(String.raw`\.teamRemoveButtonWrap`)).not.toMatch(
      /width:\s*100%/,
    );
    // The row stays a row on a phone instead of stacking.
    expect(rule(String.raw`\.teamMemberRow`)).toMatch(/flex-direction:\s*row/);
  });
});

describe("Team members empty state", () => {
  it("does not reuse the solid ink header badge, which hid its icon as a black dot", () => {
    const { container } = render(
      <TeamMembersList
        teamMembers={[]}
        {...handlers}
        teamTotalCount={0}
        teamPage={1}
        setTeamPage={vi.fn()}
      />,
    );

    expect(screen.getByText("No team members yet")).toBeInTheDocument();
    // .teamIntroIcon is filled with ink by Profile.scss; an ink-coloured icon
    // inside it is invisible.
    expect(container.querySelector(".teamIntroIcon")).toBeNull();
    expect(container.querySelector(".teamEmptyIcon svg")).not.toBeNull();
  });
});

describe("Team members list", () => {
  it("shows the count once, in the footer, not also as a chip by the heading", () => {
    render(
      <TeamMembersList
        teamMembers={members}
        {...handlers}
        teamTotalCount={2}
        teamPage={1}
        setTeamPage={vi.fn()}
      />,
    );

    expect(screen.getByText("2 team members")).toBeInTheDocument();
    expect(screen.queryByText(/^2$/)).not.toBeInTheDocument();
  });
});
