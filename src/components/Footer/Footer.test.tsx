import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  isNative: vi.fn(() => false),
  /** @type {import("vitest").Mock<() => { ios: boolean } | null>} */
  useInstallPlatform: vi.fn<() => { ios: boolean } | null>(() => null),
}));
vi.mock("../../lib/native", () => ({ isNative: mocks.isNative }));
vi.mock("../../lib/installApp", () => ({
  useInstallPlatform: mocks.useInstallPlatform,
}));
vi.mock("../InstallApp/InstallApp", () => ({ default: () => null }));

import Footer from "./Footer";

const renderFooter = () =>
  render(
    <MemoryRouter>
      <Footer />
    </MemoryRouter>,
  );
const apkLink = () => document.querySelector('a[href="/downloads/wrhse.apk"]');

describe("Footer app download", () => {
  beforeEach(() => {
    mocks.isNative.mockReturnValue(false);
    mocks.useInstallPlatform.mockReturnValue(null);
  });

  it("offers the Android download once the platform is known and not iOS", () => {
    mocks.useInstallPlatform.mockReturnValue({ ios: false });
    renderFooter();
    expect(apkLink()).toHaveAttribute("download");
  });

  it("never shows the download on iOS, or before the platform resolves", () => {
    renderFooter();
    expect(apkLink()).toBeNull();
    mocks.useInstallPlatform.mockReturnValue({ ios: true });
    renderFooter();
    expect(apkLink()).toBeNull();
  });

  it("shows the reserved business name in the footer", () => {
    renderFooter();
    expect(screen.getByText("MIRVKI TECHNOLOGIES")).toBeInTheDocument();
  });

  it("hides the Get the app section inside the Android app", () => {
    mocks.isNative.mockReturnValue(true);
    mocks.useInstallPlatform.mockReturnValue({ ios: false });
    renderFooter();
    expect(screen.queryByText("Get the app")).toBeNull();
    expect(
      screen.getByRole("link", { name: "Send us a message" }),
    ).toHaveAttribute("href", "/contact");
  });
});
