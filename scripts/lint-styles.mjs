import fs from "node:fs/promises";
import path from "node:path";
import stylelint from "stylelint";

// Existing colours are allowed by content and count, not line number, so
// adding another copy still fails. Partials share their entry file's
// baseline.
const baselinePath = new URL("../stylelint-baseline.json", import.meta.url);
const result = await stylelint.lint({
  files: "src/**/*.scss",
  configFile: "stylelint.config.mjs",
});
const counts = {};
const findings = [];
for (const file of result.results) {
  const relative = path
    .relative(process.cwd(), file.source)
    .replaceAll("\\", "/");
  const baselineSource = relative
    .replace(
      /^src\/pages\/StoreSetup\/styles\/.+$/,
      "src/pages/StoreSetup/StoreSetup.scss",
    )
    .replace(
      /^src\/pages\/WhatIsWrhse\/styles\/.+$/,
      "src/pages/WhatIsWrhse/WhatIsWrhse.scss",
    );
  const lines = (await fs.readFile(file.source, "utf8")).split(/\r?\n/);
  for (const warning of file.warnings) {
    const key = `${baselineSource}|${warning.rule}|${warning.text}|${lines
      .slice(warning.line - 1, warning.endLine || warning.line)
      .join(" ")
      .trim()}`;
    counts[key] = (counts[key] || 0) + 1;
    findings.push({
      key,
      occurrence: counts[key],
      location: `${relative}:${warning.line}`,
      text: warning.text,
    });
  }
}
const readBaseline = async () =>
  JSON.parse(await fs.readFile(baselinePath, "utf8"));

if (process.argv.includes("--write-baseline")) {
  // Growing the baseline defeats it, so that needs an explicit flag.
  const previous = await readBaseline();
  const grown = Object.entries(counts).filter(
    ([key, count]) => count > (previous[key] || 0),
  );
  if (grown.length && !process.argv.includes("--allow-growth")) {
    console.error(
      `Refusing to write ${grown.length} new or increased entries. Use a token from src/styles/_tokens.scss, or pass --allow-growth if this is deliberate.`,
    );
    process.exitCode = 1;
  } else {
    await fs.writeFile(baselinePath, JSON.stringify(counts, null, 2) + "\n");
    console.log(
      `Recorded ${Object.keys(counts).length} baseline entries (was ${Object.keys(previous).length}).`,
    );
  }
} else {
  const baseline = await readBaseline();
  const added = findings.filter(
    ({ key, occurrence }) => occurrence > (baseline[key] || 0),
  );
  // The baseline only shrinks: a colour that was replaced with a token must
  // leave it, or its slack would let the same colour back in.
  const stale = Object.entries(baseline).filter(
    ([key, count]) => (counts[key] || 0) < count,
  );
  for (const finding of added)
    console.error(
      `${finding.location}: ${finding.text} Use a token from src/styles/_tokens.scss.`,
    );
  if (stale.length)
    console.error(
      `${stale.length} baseline entries no longer match a hard-coded colour (fixed or removed). ` +
        "Shrink the baseline with: node scripts/lint-styles.mjs --write-baseline",
    );
  if (
    added.length ||
    stale.length ||
    result.results.some((file) => file.parseErrors?.length)
  )
    process.exitCode = 1;
  else console.log("Stylelint: no new hard-coded colors.");
}
