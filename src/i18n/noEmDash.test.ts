import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

// The product writes no em dashes in text people read. They were removed from
// every dictionary and from the SEO descriptions; this keeps them out.
const EM_DASH = "—";

describe("no em dashes in user-facing text", () => {
  const dir = resolve("src/i18n/messages");
  const dictionaries = readdirSync(dir).filter((name) =>
    name.endsWith(".json"),
  );

  it("finds the dictionaries", () => {
    expect(dictionaries.length).toBeGreaterThanOrEqual(3);
  });

  it.each(dictionaries)("%s has none", (name) => {
    const lines = readFileSync(join(dir, name), "utf8").split("\n");
    const hits = lines
      .map((line, index) => ({ line: index + 1, text: line }))
      .filter(({ text }) => text.includes(EM_DASH));
    expect(hits).toEqual([]);
  });

  it("keeps them out of the prerendered page descriptions", () => {
    const source = readFileSync(resolve("scripts/prerender.mjs"), "utf8");
    const hits = source
      .split("\n")
      .filter(
        (line) => line.includes(EM_DASH) && !/^\s*(\/\/|\*|\/\*)/.test(line),
      );
    expect(hits).toEqual([]);
  });
});
