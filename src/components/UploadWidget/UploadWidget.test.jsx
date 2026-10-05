import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import UploadWidgetComponent from "./UploadWidget";

// The component is untyped JS, so TS reads every destructured prop as required.
const UploadWidget = /** @type {import("react").FC<any>} */ (
  UploadWidgetComponent
);

const SCRIPT_ID = "cloudinary-upload-widget-script";

/** @typedef {(error: unknown, result?: { event: string, info?: { secure_url: string } }) => void} WidgetCallback */

/** @type {WidgetCallback | undefined} */
let widgetCallback;
const widget = { open: vi.fn(), destroy: vi.fn() };
const createUploadWidget = vi.fn(
  (/** @type {unknown} */ _config, /** @type {WidgetCallback} */ cb) => {
    widgetCallback = cb;
    return widget;
  },
);

const win = /** @type {Window & { cloudinary?: unknown }} */ (window);

const script = () =>
  /** @type {HTMLScriptElement | null} */ (document.getElementById(SCRIPT_ID));

/** Simulates the Cloudinary script finishing its download. */
const finishLoading = () => {
  act(() => {
    win.cloudinary = { createUploadWidget };
    script()?.dispatchEvent(new Event("load"));
  });
};

beforeEach(() => {
  widgetCallback = undefined;
  createUploadWidget.mockClear();
  widget.open.mockClear();
  widget.destroy.mockClear();
});

afterEach(() => {
  delete win.cloudinary;
  script()?.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("UploadWidget", () => {
  it("injects the Cloudinary script and waits for it", () => {
    render(<UploadWidget uwConfig={{}} onUpload={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Loading uploader…" });
    expect(button).toBeDisabled();
    expect(script()?.src).toBe(
      "https://upload-widget.cloudinary.com/global/all.js",
    );
    expect(createUploadWidget).not.toHaveBeenCalled();
  });

  it("creates the widget once loaded and opens it on click", () => {
    const uwConfig = { cloudName: "demo" };
    render(<UploadWidget uwConfig={uwConfig} onUpload={vi.fn()} />);
    finishLoading();

    expect(createUploadWidget).toHaveBeenCalledWith(
      uwConfig,
      expect.any(Function),
    );
    fireEvent.click(screen.getByRole("button", { name: "Upload image" }));
    expect(widget.open).toHaveBeenCalledTimes(1);
  });

  it("reuses an already loaded Cloudinary global without a new script", () => {
    win.cloudinary = { createUploadWidget };
    render(<UploadWidget uwConfig={{}} onUpload={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Upload image" })).toBeEnabled();
    expect(script()).toBeNull();
  });

  it("attaches to a script tag another instance already added", () => {
    const existing = document.createElement("script");
    existing.id = SCRIPT_ID;
    document.body.appendChild(existing);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    render(<UploadWidget uwConfig={{}} onUpload={vi.fn()} />);
    expect(document.querySelectorAll(`#${SCRIPT_ID}`)).toHaveLength(1);

    existing.dispatchEvent(new Event("error"));
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("existing <script> tag"),
    );

    finishLoading();
    expect(screen.getByRole("button", { name: "Upload image" })).toBeEnabled();
  });

  it("logs when its own script is blocked", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<UploadWidget uwConfig={{}} onUpload={vi.fn()} />);
    script()?.dispatchEvent(new Event("error"));
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("upload-widget.cloudinary.com"),
    );
  });

  it("reports upload state and each uploaded URL", () => {
    const onUpload = vi.fn();
    const onUploadStateChange = vi.fn();
    render(
      <UploadWidget
        uwConfig={{}}
        onUpload={onUpload}
        onUploadStateChange={onUploadStateChange}
      />,
    );
    finishLoading();
    const cb = /** @type {WidgetCallback} */ (widgetCallback);

    cb(null, { event: "upload-added" });
    expect(onUploadStateChange).toHaveBeenLastCalledWith(true);

    cb(null, {
      event: "success",
      info: { secure_url: "https://res.cloudinary.com/x.png" },
    });
    expect(onUpload).toHaveBeenCalledWith("https://res.cloudinary.com/x.png");
    expect(onUploadStateChange).toHaveBeenLastCalledWith(false);

    cb(null, { event: "close" });
    expect(onUploadStateChange).toHaveBeenLastCalledWith(false);

    cb(null, { event: "queues-end" });
    expect(onUpload).toHaveBeenCalledTimes(1);
    expect(onUploadStateChange).toHaveBeenCalledTimes(3);
  });

  // ProductForm hides the uploader once it has two photos, so the widget is
  // unmounted by the second upload's own success and "close" never arrives.
  it("ends the upload state before handing over the photo", () => {
    /** @type {boolean[]} */
    const states = [];
    const onUpload = vi.fn(() => {
      expect(states.at(-1)).toBe(false);
    });
    render(
      <UploadWidget
        uwConfig={{}}
        onUpload={onUpload}
        onUploadStateChange={(/** @type {boolean} */ s) => states.push(s)}
      />,
    );
    finishLoading();
    const cb = /** @type {WidgetCallback} */ (widgetCallback);
    cb(null, { event: "upload-added" });
    cb(null, {
      event: "success",
      info: { secure_url: "https://res.cloudinary.com/y.png" },
    });
    expect(onUpload).toHaveBeenCalledTimes(1);
    expect(states).toEqual([true, false]);
  });

  it("ends the upload state if unmounted mid-upload, and only then", () => {
    const onUploadStateChange = vi.fn();
    const first = render(
      <UploadWidget
        uwConfig={{}}
        onUpload={vi.fn()}
        onUploadStateChange={onUploadStateChange}
      />,
    );
    finishLoading();
    /** @type {WidgetCallback} */ (widgetCallback)(null, {
      event: "upload-added",
    });
    first.unmount();
    expect(onUploadStateChange).toHaveBeenLastCalledWith(false);

    onUploadStateChange.mockClear();
    const second = render(
      <UploadWidget
        uwConfig={{}}
        onUpload={vi.fn()}
        onUploadStateChange={onUploadStateChange}
      />,
    );
    second.unmount();
    expect(onUploadStateChange).not.toHaveBeenCalled();
  });

  it("logs widget errors without reporting an upload", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const onUpload = vi.fn();
    render(<UploadWidget uwConfig={{}} onUpload={onUpload} />);
    finishLoading();

    const failure = new Error("quota");
    /** @type {WidgetCallback} */ (widgetCallback)(failure);
    expect(error).toHaveBeenCalledWith(failure);
    expect(onUpload).not.toHaveBeenCalled();
  });

  it("tolerates a missing upload-state callback", () => {
    render(<UploadWidget uwConfig={{}} onUpload={vi.fn()} />);
    finishLoading();
    const cb = /** @type {WidgetCallback} */ (widgetCallback);
    expect(() => {
      cb(null, { event: "upload-added" });
      cb(null, { event: "close" });
    }).not.toThrow();
  });

  it("destroys the widget on unmount", () => {
    const { unmount } = render(
      <UploadWidget uwConfig={{}} onUpload={vi.fn()} />,
    );
    finishLoading();
    unmount();
    expect(widget.destroy).toHaveBeenCalledTimes(1);
  });

  it("gives up after 20s, suggests the URL field and retries", () => {
    vi.useFakeTimers();
    render(<UploadWidget uwConfig={{}} onUpload={vi.fn()} />);
    const first = script();

    act(() => {
      vi.advanceTimersByTime(20000);
    });
    expect(screen.getByText(/Uploader unavailable/)).toHaveTextContent(
      "Paste a URL above, or",
    );

    fireEvent.click(screen.getByRole("button", { name: "try again" }));
    expect(
      screen.getByRole("button", { name: "Loading uploader…" }),
    ).toBeInTheDocument();
    // The failed tag is replaced so the browser fetches it again.
    expect(script()).not.toBe(first);
    expect(document.querySelectorAll(`#${SCRIPT_ID}`)).toHaveLength(1);
  });

  it("omits the URL suggestion when there is no URL field", () => {
    vi.useFakeTimers();
    render(
      <UploadWidget uwConfig={{}} onUpload={vi.fn()} hasUrlFallback={false} />,
    );
    act(() => {
      vi.advanceTimersByTime(20000);
    });
    expect(screen.getByText(/Uploader unavailable/)).not.toHaveTextContent(
      "Paste a URL",
    );
  });
});
