import fs from "node:fs/promises";
import path from "node:path";

const sourceRoot = path.resolve("src");
const baselinePath = path.resolve("file-size-baseline.json");
const limit = 400;
const baseline = await fs
  .readFile(baselinePath, "utf8")
  .then(JSON.parse)
  .catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });

const current = {};
const oversizedNewFiles = [];
async function inspect(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await inspect(filename);
    } else if (/\.[jt]sx?$/.test(entry.name)) {
      const lines = (await fs.readFile(filename, "utf8")).split(/\r?\n/).length;
      const relative = path
        .relative(process.cwd(), filename)
        .replaceAll("\\", "/");
      if (lines > limit) current[relative] = lines;
      if (lines > limit && baseline && !(relative in baseline)) {
        oversizedNewFiles.push(`${relative} (${lines} lines)`);
      }
    }
  }
}
await inspect(sourceRoot);

if (!baseline) {
  if (!process.argv.includes("--write-baseline")) {
    console.error(
      `Missing ${path.basename(baselinePath)}; create it with --write-baseline.`,
    );
    process.exitCode = 1;
  } else {
    await fs.writeFile(baselinePath, `${JSON.stringify(current, null, 2)}\n`);
    console.log(
      `Created file-size baseline for ${Object.keys(current).length} files.`,
    );
  }
} else {
  const grown = Object.entries(current).filter(
    ([filename, lines]) => lines > (baseline[filename] || 0),
  );
  const stale = Object.entries(baseline).filter(
    ([filename, lines]) => (current[filename] || 0) < lines,
  );

  if (process.argv.includes("--write-baseline")) {
    if (grown.length || oversizedNewFiles.length) {
      console.error(
        "Refusing to grow the file-size baseline; reduce these files first:",
        [...grown.map(([filename]) => filename), ...oversizedNewFiles].join(
          ", ",
        ),
      );
      process.exitCode = 1;
    } else {
      await fs.writeFile(baselinePath, `${JSON.stringify(current, null, 2)}\n`);
      console.log(
        `File-size baseline shrunk: ${Object.keys(current).length} files (was ${Object.keys(baseline).length}).`,
      );
    }
  } else if (grown.length || stale.length || oversizedNewFiles.length) {
    if (grown.length)
      console.error(
        "Files grew past their baseline:",
        grown
          .map(
            ([filename, lines]) =>
              `${filename} (${baseline[filename]} → ${lines})`,
          )
          .join(", "),
      );
    if (oversizedNewFiles.length)
      console.error(
        "New files over 400 lines are forbidden:",
        oversizedNewFiles.join(", "),
      );
    if (stale.length)
      console.error(
        "Update the baseline after shrinking or deleting files with: node scripts/check-file-size.mjs --write-baseline\n  " +
          stale.map(([filename]) => filename).join("\n  "),
      );
    process.exitCode = 1;
  } else {
    console.log(
      `File-size baseline: ${Object.keys(current).length} files; no growth.`,
    );
  }
}
