import fs from "node:fs/promises";
import path from "node:path";

const baselinePath = new URL("../typecheck-baseline.json", import.meta.url);
const baseline = JSON.parse(await fs.readFile(baselinePath, "utf8"));
const found = {};
const lineSuppressions = [];
async function inspect(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) await inspect(filename);
    else if (/\.[jt]sx?$/.test(entry.name)) {
      const source = await fs.readFile(filename, "utf8");
      const name = filename.replaceAll("\\", "/");
      const count = source.match(/@ts-nocheck/g)?.length || 0;
      if (count) found[name] = count;
      // Line-level suppressions hide one error at a time and are easy to add
      // without anyone noticing, so they get no baseline at all:
      //   @ts-ignore       never.
      //   @ts-expect-error only in *.typecheck.ts, where a type test asserts
      //                    that the compiler REJECTS some input.
      const allowsExpectError = /\.typecheck\.tsx?$/.test(name);
      for (const [index, line] of source.split(/\r?\n/).entries()) {
        if (
          /@ts-ignore\b/.test(line) ||
          (!allowsExpectError && /@ts-expect-error\b/.test(line))
        )
          lineSuppressions.push(`${name}:${index + 1}`);
      }
    }
  }
}
await inspect("src");
const extra = Object.entries(found).filter(
  ([filename, count]) => count > (baseline[filename] || 0),
);
if (extra.length || lineSuppressions.length) {
  if (extra.length)
    console.error(
      "New unchecked source files/directives are forbidden:",
      extra.map(([filename]) => filename).join(", "),
    );
  if (lineSuppressions.length)
    console.error(
      "@ts-ignore is forbidden, and @ts-expect-error is only allowed in *.typecheck.ts type tests:",
      lineSuppressions.join(", "),
    );
  process.exitCode = 1;
} else {
  console.log(
    `Type suppression baseline: ${Object.keys(found).length} existing files; no new unchecked files.`,
  );
}
