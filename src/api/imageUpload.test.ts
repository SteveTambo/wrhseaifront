import { describe, expect, it, vi } from "vitest";
import { uploadMerchantImage } from "./imageUpload";

vi.mock("../config", () => ({
  config: { apiUrl: "https://api.wrhse.top/api" },
}));

describe("uploadMerchantImage", () => {
  it("sends a bounded image to the API with same-site credentials", async () => {
    let requestUrl = "";
    let requestInit: RequestInit | undefined;
    const fetchImpl: typeof fetch = async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(
        JSON.stringify({ imageUrl: "https://res.cloudinary.com/demo/a.png" }),
        { status: 200 },
      );
    };
    const file = new File(["png"], "photo.png", { type: "image/png" });
    await expect(uploadMerchantImage(file, "product", fetchImpl)).resolves.toBe(
      "https://res.cloudinary.com/demo/a.png",
    );
    expect(requestUrl).toContain("/images?purpose=product");
    expect(requestInit?.credentials).toBe("include");
    expect(requestInit?.headers).toMatchObject({
      "content-type": "image/png",
      "x-file-name": "photo.png",
    });
    expect(requestInit?.body).toBe(file);
  });

  it("rejects unsupported, empty, and oversized files without a request", async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    await expect(
      uploadMerchantImage(
        new File(["x"], "text.txt", { type: "text/plain" }),
        "product",
        fetchImpl,
      ),
    ).rejects.toThrow(/supported image/);
    await expect(
      uploadMerchantImage(
        new File([], "empty.png", { type: "image/png" }),
        "product",
        fetchImpl,
      ),
    ).rejects.toThrow(/supported image/);
    await expect(
      uploadMerchantImage(
        new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
          type: "image/png",
        }),
        "product",
        fetchImpl,
      ),
    ).rejects.toThrow(/supported image/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
