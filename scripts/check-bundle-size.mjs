import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import {
  LIMITS,
  evaluateBudgets,
  linkedModuleScripts,
  linkedStylesheets,
} from "./bundle-budget.mjs";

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
            gzipSize: /\.(?:css|js)$/.test(path)
              ? gzipSync(await readFile(path)).length
              : undefined,
          }));
    }),
  ).then((groups) => groups.flat());
}

const files = await filesIn(assetsDir);
const javascript = await Promise.all(
  files
    .filter((file) => file.path.endsWith(".js"))
    .map((file) => readFile(file.path, "utf8")),
);
const html = await readFile(join(dist, "index.html"), "utf8");
let entryHtml = html;
try {
  entryHtml = await readFile(join(dist, "ssr-template.html"), "utf8");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
if (
  [...javascript, html].some((source) =>
    /VITE_SOLANA_RPC|solana-(?:mainnet|devnet)\.g\.alchemy\.com\/v2\//i.test(
      source,
    ),
  )
) {
  console.error(
    "Browser bundles must not contain Solana RPC environment values or keyed RPC endpoints.",
  );
  process.exit(1);
}
const mainCss = linkedStylesheets(html);
const mainJs = linkedModuleScripts(entryHtml);
const homeJs = linkedModuleScripts(html);
const { summary, failures } = evaluateBudgets({
  files,
  mainCss,
  mainJs,
  homeJs,
  limits: LIMITS,
});

console.log(`Bundle sizes: ${summary.join("; ")}`);
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
