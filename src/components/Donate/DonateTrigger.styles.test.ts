import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (name: string) =>
  readFileSync(join(import.meta.dirname, name), "utf8");

// DonateLauncher is in the Store page chunk; Donate and Donate.scss load lazily.
// The server-rendered button must not depend on the lazy stylesheet.
describe("Donate button styles", () => {
  it("lives in a stylesheet the launcher imports, not the lazy one", () => {
    expect(read("DonateTrigger.scss")).toContain(".donateTrigger");
    expect(read("Donate.scss")).not.toContain(".donateTrigger");
    expect(read("DonateLauncher.tsx")).toContain(
      'import "./DonateTrigger.scss"',
    );
    expect(read("Donate.tsx")).toContain('import "./DonateTrigger.scss"');
  });
});
