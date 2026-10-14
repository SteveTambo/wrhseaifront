import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { evaluateBudgets, linkedStylesheets } from "./bundle-budget.mjs";

// The limits and why they measure what they do live in bundle-budget.mjs.
const dist = join(process.cwd(), "dist");
const assetsDir = join(dist, "assets");

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return Promise.all(
    entries.flatMap((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory()
        ? filesIn(path)
        : stat(path).then(async (info) => ({
            path,
            size: info.size,
            // Only stylesheets are budgeted compressed.
            gzipSize: path.endsWith(".css")
              ? gzipSync(await readFile(path)).length
              : undefined,
          }));
    }),
  ).then((groups) => groups.flat());
}

const files = await filesIn(assetsDir);
const mainCss = linkedStylesheets(
  await readFile(join(dist, "index.html"), "utf8"),
);
const { summary, failures } = evaluateBudgets({ files, mainCss });

console.log(`Bundle sizes: ${summary.join("; ")}`);
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
