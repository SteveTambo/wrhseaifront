import React from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import useDocumentMeta from "./useDocumentMeta";

/** @param {any} props */
function Page(props) {
  useDocumentMeta(props);
  return null;
}

const tag = (/** @type {string} */ selector, /** @type {string} */ attr) =>
  document.head.querySelector(selector)?.getAttribute(attr);

beforeEach(() => {
  document.head.innerHTML = `
    <meta name="description" content="default description">
    <meta property="og:title" content="WRHSE">
    <meta property="og:description" content="default description">
    <meta property="og:url" content="https://www.wrhse.top/">
    <meta name="twitter:title" content="WRHSE">
    <meta name="twitter:description" content="default description">
    <link rel="canonical" href="https://www.wrhse.top/">`;
  document.title = "WRHSE";
});
afterEach(() => {
  document.head.innerHTML = "";
});

describe("useDocumentMeta", () => {
  it("sets the title, social tags and a canonical URL that matches og:url", () => {
    render(
      <Page title="Contact" description="Get in touch." path="/contact" />,
    );
    expect(document.title).toBe("Contact · WRHSE");
    expect(tag("meta[property='og:title']", "content")).toBe("Contact · WRHSE");
    expect(tag("meta[name='twitter:description']", "content")).toBe(
      "Get in touch.",
    );
    expect(tag("link[rel='canonical']", "href")).toBe(
      "https://www.wrhse.top/contact",
    );
    expect(tag("meta[property='og:url']", "content")).toBe(
      tag("link[rel='canonical']", "href"),
    );
  });

  it("restores the previous tags when the page unmounts", () => {
    const { unmount } = render(
      <Page title="Contact" description="Get in touch." path="/contact" />,
    );
    unmount();
    expect(document.title).toBe("WRHSE");
    expect(tag("meta[name='description']", "content")).toBe(
      "default description",
    );
    expect(tag("link[rel='canonical']", "href")).toBe("https://www.wrhse.top/");
  });

  it("leaves tags it was not given untouched", () => {
    render(<Page title="Terms" />);
    expect(document.title).toBe("Terms · WRHSE");
    expect(tag("meta[name='description']", "content")).toBe(
      "default description",
    );
    expect(tag("link[rel='canonical']", "href")).toBe("https://www.wrhse.top/");
  });

  it("adds a noindex robots tag while mounted and removes it afterwards", () => {
    const { unmount } = render(<Page title="Status" noindex />);
    expect(tag("meta[name='robots']", "content")).toBe("noindex, nofollow");
    unmount();
    expect(document.head.querySelector("meta[name='robots']")).toBeNull();
  });

  it("restores an existing robots tag", () => {
    document.head.insertAdjacentHTML(
      "beforeend",
      '<meta name="robots" content="index,follow">',
    );
    const { unmount } = render(<Page title="Status" noindex />);
    expect(tag("meta[name='robots']", "content")).toBe("noindex, nofollow");
    unmount();
    expect(tag("meta[name='robots']", "content")).toBe("index,follow");
  });
});
