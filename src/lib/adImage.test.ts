import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AD_HEIGHT,
  AD_WIDTH,
  canUploadAdPhotos,
  cropGeometry,
  renderCrop,
  uploadAdPhoto,
  validateSourceFile,
} from "./adImage";

vi.mock("../config", () => ({
  config: { apiUrl: "https://api.wrhse.top/api" },
}));

afterEach(() => {
  vi.restoreAllMocks();
});

describe("cropGeometry", () => {
  const frame = { frameW: 300, frameH: 355.5 };

  it("covers the frame at zoom 1 and never leaves a gap", () => {
    const g = cropGeometry({
      imgW: 3000,
      imgH: 2000,
      ...frame,
      ox: 50,
      oy: 50,
    });
    expect(g.ox).toBe(0);
    expect(g.oy).toBe(0);
    // A landscape original is as tall as the frame, so the source is full height.
    expect(g.source.height).toBeCloseTo(2000, 5);
    expect(g.source.width / g.source.height).toBeCloseTo(
      AD_WIDTH / AD_HEIGHT,
      3,
    );
  });

  it("clamps a drag so the photo stays under the frame", () => {
    const g = cropGeometry({
      imgW: 3000,
      imgH: 2000,
      ...frame,
      ox: -99999,
      oy: -5,
    });
    expect(g.ox).toBeCloseTo(frame.frameW - 3000 * g.scale, 5);
    expect(g.oy).toBe(0);
    expect(g.source.x + g.source.width).toBeCloseTo(3000, 3);
  });

  it("zooming in shrinks the source and keeps its proportions", () => {
    const wide = cropGeometry({ imgW: 4000, imgH: 4000, ...frame, zoom: 1 });
    const tight = cropGeometry({ imgW: 4000, imgH: 4000, ...frame, zoom: 2 });
    expect(tight.source.width).toBeCloseTo(wide.source.width / 2, 3);
    expect(tight.source.width / tight.source.height).toBeCloseTo(
      wide.source.width / wide.source.height,
      3,
    );
  });

  it("does not zoom out past the frame", () => {
    expect(
      cropGeometry({ imgW: 3000, imgH: 2000, ...frame, zoom: 0.2 }).scale,
    ).toBe(cropGeometry({ imgW: 3000, imgH: 2000, ...frame, zoom: 1 }).scale);
  });
});

describe("renderCrop", () => {
  it("draws the selected source into a standard-size JPEG canvas", async () => {
    const image = new Image();
    const source = { x: 10, y: 20, width: 1200, height: 1400 };
    const blob = new Blob(["crop"], { type: "image/jpeg" });
    const drawImage = vi.fn();
    const context = { drawImage } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      context,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      function (this: HTMLCanvasElement, callback) {
        expect(this.width).toBe(AD_WIDTH);
        expect(this.height).toBe(AD_HEIGHT);
        callback(blob);
      },
    );

    await expect(renderCrop(image, source)).resolves.toBe(blob);
    expect(drawImage).toHaveBeenCalledWith(
      image,
      source.x,
      source.y,
      source.width,
      source.height,
      0,
      0,
      AD_WIDTH,
      AD_HEIGHT,
    );
  });

  it("rejects when the browser cannot create a 2D canvas context", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    await expect(
      renderCrop(new Image(), { x: 0, y: 0, width: 100, height: 100 }),
    ).rejects.toThrow();
  });

  it("rejects when JPEG encoding returns no blob", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (callback) => callback(null),
    );

    await expect(
      renderCrop(new Image(), { x: 0, y: 0, width: 100, height: 100 }),
    ).rejects.toThrow();
  });
});

describe("validateSourceFile", () => {
  it("accepts JPEG, PNG and WebP under 15 MB only", () => {
    expect(validateSourceFile({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(validateSourceFile({ type: "image/webp", size: 1000 })).toBeNull();
    expect(validateSourceFile({ type: "image/gif", size: 1000 })).toMatch(
      /JPEG, PNG or WebP/,
    );
    expect(
      validateSourceFile({ type: "image/png", size: 16 * 1024 * 1024 }),
    ).toMatch(/15 MB/);
    expect(validateSourceFile(null)).toMatch(/Choose/);
  });
});

describe("uploadAdPhoto", () => {
  it("reports whether the API is configured for photo uploads", () => {
    expect(canUploadAdPhotos()).toBe(true);
  });

  it("uploads through the authenticated WRHSE API and returns its delivery URL", async () => {
    let requestUrl = "";
    let requestInit: RequestInit | undefined;
    const ok: typeof fetch = async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(
        JSON.stringify({
          imageUrl: "https://res.cloudinary.com/x/image/upload/v1/a.jpg",
        }),
        { status: 200 },
      );
    };
    expect(
      await uploadAdPhoto(new Blob(["x"], { type: "image/jpeg" }), ok),
    ).toBe("https://res.cloudinary.com/x/image/upload/v1/a.jpg");
    expect(requestUrl).toContain("/images?purpose=advertising");
    expect(requestInit?.credentials).toBe("include");
    const refused: typeof fetch = async () =>
      new Response(JSON.stringify({ error: { message: "Please sign in." } }), {
        status: 401,
      });
    await expect(
      uploadAdPhoto(new Blob(["x"], { type: "image/jpeg" }), refused),
    ).rejects.toThrow("Please sign in.");
  });

  it("uses the localized fallback when the upload error has no message", async () => {
    const failed: typeof fetch = async () => {
      throw new Error("");
    };

    await expect(
      uploadAdPhoto(new Blob(["x"], { type: "image/jpeg" }), failed),
    ).rejects.toThrow();
  });
});
