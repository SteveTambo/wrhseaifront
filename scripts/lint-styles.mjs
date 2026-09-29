import fs from "node:fs/promises";
import path from "node:path";
import stylelint from "stylelint";

// Existing declarations are grandfathered by content and occurrence count,
// not line number: adding another copy of a legacy color still fails. Partial
// files share their entry stylesheet's baseline namespace so splitting a
// stylesheet doesn't multiply accepted-debt records.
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
if (process.argv.includes("--write-baseline")) {
  await fs.writeFile(baselinePath, JSON.stringify(counts, null, 2) + "\n");
  console.log(
    "Recorded existing color declarations. Review baseline changes before committing.",
  );
} else {
  const baseline = JSON.parse(await fs.readFile(baselinePath, "utf8"));
  const added = findings.filter(
    ({ key, occurrence }) => occurrence > (baseline[key] || 0),
  );
  for (const finding of added)
    console.error(
      `${finding.location}: ${finding.text} Use a token from src/styles/_tokens.scss.`,
    );
  if (added.length || result.results.some((file) => file.parseErrors?.length))
    process.exitCode = 1;
  else console.log("Stylelint: no new hard-coded colors.");
}
