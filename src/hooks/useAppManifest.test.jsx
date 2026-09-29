// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// useAppManifest: borrowing <link rel="manifest"> for the page that's open.
//
// The restore half is the part worth a test. One document serves every
// route, so a store page that swapped the manifest and left it swapped
// would have the next page a buyer navigated to — the cart, another
// store, the front page — offering to install itself as the store they
// walked out of.

import React from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { render } from "@testing-library/react";

import useAppManifest from "./useAppManifest";

function Page({ href }) {
  useAppManifest(href);
  return null;
}

const manifestHref = () =>
  document.querySelector("link[rel='manifest']")?.getAttribute("href");

beforeEach(() => {
  document.head.innerHTML = '<link rel="manifest" href="/site.webmanifest" />';
});

describe("useAppManifest", () => {
  it("points the document at the given manifest", () => {
    render(<Page href="/app.webmanifest?start=/store/vipwc" />);
    expect(manifestHref()).toBe("/app.webmanifest?start=/store/vipwc");
  });

  it("puts the site manifest back when the page unmounts", () => {
    const { unmount } = render(
      <Page href="/app.webmanifest?start=/store/vipwc" />,
    );
    unmount();
    expect(manifestHref()).toBe("/site.webmanifest");
  });

  it("follows the store as the href changes", () => {
    const { rerender } = render(
      <Page href="/app.webmanifest?start=/store/one" />,
    );
    rerender(<Page href="/app.webmanifest?start=/store/two" />);
    expect(manifestHref()).toBe("/app.webmanifest?start=/store/two");
  });

  it("leaves the site manifest alone until the store has loaded", () => {
    render(<Page href={null} />);
    expect(manifestHref()).toBe("/site.webmanifest");
  });

  it("does nothing on a document with no manifest link", () => {
    document.head.innerHTML = "";
    expect(() =>
      render(<Page href="/app.webmanifest?start=/store/vipwc" />),
    ).not.toThrow();
  });
});
