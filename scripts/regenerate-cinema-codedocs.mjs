import fs from "node:fs";

// Refresh changed source sections without replacing unrelated stack documents.
const sections = [
  [
    "merchantwrhse/wrhseapi/docs/ARCHITECTURE.md",
    new URL("../../wrhseapi/docs/ARCHITECTURE.md", import.meta.url),
  ],
  [
    "merchantwrhse/wrhseapi/docs/API-SPEC.md",
    new URL("../../wrhseapi/docs/API-SPEC.md", import.meta.url),
  ],
  ["merchantwrhse/wrhseclient/docs/CODE-SPEC.md", "docs/CODE-SPEC.md"],
];
let snapshot = fs.readFileSync("CODEDOCS.md", "utf8").replaceAll("\r\n", "\n");
for (const [source, path] of sections) {
  const marker = `_Source: \`${source}\`_\n\n`;
  const start = snapshot.indexOf(marker) + marker.length;
  if (start < marker.length)
    throw new Error(`Missing documentation source: ${source}`);
  const nextSource = snapshot.indexOf("\n_Source: ", start);
  const nextHeading =
    nextSource < 0 ? -1 : snapshot.lastIndexOf("\n### ", nextSource);
  const separator =
    nextHeading < 0 ? -1 : snapshot.lastIndexOf("\n---\n", nextHeading);
  const end =
    separator >= start &&
    /\n## [^\n]+\n/.test(snapshot.slice(separator, nextHeading))
      ? separator
      : nextHeading;
  if (end < 0) throw new Error(`Missing section boundary: ${source}`);
  let fenced = false;
  const body = fs
    .readFileSync(path, "utf8")
    .replaceAll("\r\n", "\n")
    .trimEnd()
    .split("\n")
    .map((line) => {
      if (line.startsWith("```")) fenced = !fenced;
      return fenced ? line : line.replace(/^(#{1,4}) /, "$1## ");
    })
    .join("\n");
  snapshot = snapshot.slice(0, start) + body + "\n" + snapshot.slice(end);
}
snapshot = snapshot.replace(
  /Generated \d{4}-\d{2}-\d{2}/,
  "Generated 2026-10-14",
);
fs.writeFileSync("CODEDOCS.md", snapshot);
