import fs from "node:fs/promises";
import path from "node:path";
import { ESLint } from "eslint";

const baselinePath = path.resolve("complexity-baseline.json");
const baseline = await fs
  .readFile(baselinePath, "utf8")
  .then(JSON.parse)
  .catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });

const eslint = new ESLint({
  overrideConfig: [
    {
      files: ["src/**/*.{js,jsx,ts,tsx}"],
      rules: {
        "max-lines-per-function": [
          "warn",
          { max: 150, skipBlankLines: true, skipComments: true },
        ],
        complexity: ["warn", 20],
      },
    },
  ],
});
const results = await eslint.lintFiles(["src"]);
const metrics = {};
for (const result of results) {
  const filename = path
    .relative(process.cwd(), result.filePath)
    .replaceAll("\\", "/");
  for (const message of result.messages) {
    if (
      message.severity !== 1 ||
      !["max-lines-per-function", "complexity"].includes(message.ruleId)
    )
      continue;
    const metric = Number(message.message.match(/\((\d+)\)/)?.[1]);
    const label = message.message.replace(/\(\d+\)/, "(#)");
    if (!Number.isFinite(metric)) continue;
    const key = `${filename}|${message.ruleId}|${label}`;
    metrics[key] = Math.max(metrics[key] || 0, metric);
  }
}

if (!baseline) {
  if (!process.argv.includes("--write-baseline")) {
    console.error(
      "Missing complexity-baseline.json; create it with --write-baseline.",
    );
    process.exitCode = 1;
  } else {
    await fs.writeFile(
      baselinePath,
      `${JSON.stringify(Object.fromEntries(Object.entries(metrics).sort()), null, 2)}\n`,
    );
    console.log(
      `Created complexity baseline for ${Object.keys(metrics).length} warnings.`,
    );
  }
} else {
  const grown = Object.entries(metrics).filter(
    ([key, value]) => value > (baseline[key] || 0),
  );
  const added = Object.keys(metrics).filter((key) => !(key in baseline));
  const stale = Object.keys(baseline).filter((key) => !(key in metrics));

  if (process.argv.includes("--write-baseline")) {
    if (grown.length || added.length) {
      console.error(
        "Refusing to grow the complexity baseline; reduce existing warnings first:",
        [...new Set([...grown.map(([key]) => key), ...added])].join("\n  "),
      );
      process.exitCode = 1;
    } else {
      await fs.writeFile(
        baselinePath,
        `${JSON.stringify(Object.fromEntries(Object.entries(metrics).sort()), null, 2)}\n`,
      );
      console.log(
        `Complexity baseline shrunk: ${Object.keys(metrics).length} warnings (was ${Object.keys(baseline).length}).`,
      );
    }
  } else if (grown.length || added.length || stale.length) {
    if (grown.length)
      console.error(
        "Existing functions grew more complex:",
        grown
          .map(([key, value]) => `${key}: ${baseline[key]} → ${value}`)
          .join("\n  "),
      );
    if (added.length)
      console.error("New oversized or complex functions:", added.join("\n  "));
    if (stale.length)
      console.error(
        "Remove fixed functions from the baseline with: node scripts/check-complexity.mjs --write-baseline\n  " +
          stale.join("\n  "),
      );
    process.exitCode = 1;
  } else {
    console.log(
      `Complexity baseline: ${Object.keys(metrics).length} existing warnings; no growth.`,
    );
  }
}
