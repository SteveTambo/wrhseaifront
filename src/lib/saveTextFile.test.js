// @ts-nocheck
import { describe, expect, it, vi } from "vitest";
import { saveTextFile } from "./saveTextFile";

const writeFile = vi.hoisted(() =>
  vi.fn(async () => ({ uri: "file:///cache/a.csv" })),
);
const share = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("@capacitor/filesystem", () => ({
  Filesystem: { writeFile },
  Directory: { Cache: "CACHE" },
  Encoding: { UTF8: "utf8" },
}));
vi.mock("@capacitor/share", () => ({ Share: { share } }));

describe("saveTextFile", () => {
  it("shares the file from the Android app", async () => {
    expect(await saveTextFile("a.csv", "x,y", { native: true })).toBe("shared");
    expect(writeFile).toHaveBeenCalledWith({
      path: "a.csv",
      data: "x,y",
      directory: "CACHE",
      encoding: "utf8",
    });
    expect(share).toHaveBeenCalledWith({
      title: "a.csv",
      url: "file:///cache/a.csv",
    });
  });

  it("downloads through an anchor in a browser", async () => {
    const create = vi.fn(() => "blob:x");
    const revoke = vi.fn();
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    expect(await saveTextFile("a.csv", "x,y", { native: false })).toBe("saved");
    expect(click).toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledWith("blob:x");
    click.mockRestore();
  });
});
