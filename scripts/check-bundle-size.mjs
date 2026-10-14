import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const assetsDir = join(process.cwd(), "dist", "assets");
const limits = {
  // Current production output is about 3 MB JS, 355 KB CSS and 482 KB for
  // the largest chunk. Keep roughly 15% headroom so these limits catch drift.
  // (CSS grew about 12 KB when px became rem for desktop scaling: same rules,
  // longer numbers.)
  // Raised from 3.45 MB on 2026-10-12 for EVM checkout: ethers is a ~260 KB chunk loaded
  // only when a buyer pays on Base or Polygon, so first-page load is unchanged.
  jsTotal: 3.8 * 1024 * 1024,
  // Raised from 410 KB on 2026-10-14 (the build measured 413 KB) for the Cinema
  // storefront: its purple theme and placeholder art, the cinema ticket and
  // attendee styles, and the restyled cancel-screening panel and confirmation
  // dialogs. About 10 KB, and still about 4% under this limit.
  cssTotal: 430 * 1024,
  largestJs: 550 * 1024,
};

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return Promise.all(
    entries.flatMap((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory()
        ? filesIn(path)
        : stat(path).then((info) => ({ path, size: info.size }));
    }),
  ).then((groups) => groups.flat());
}

const files = await filesIn(assetsDir);
const js = files.filter(({ path }) => path.endsWith(".js"));
const css = files.filter(({ path }) => path.endsWith(".css"));
const total = (items) => items.reduce((sum, item) => sum + item.size, 0);
const jsTotal = total(js);
const cssTotal = total(css);
const largestJs = Math.max(0, ...js.map((item) => item.size));

console.log(
  `Bundle sizes: JS ${(jsTotal / 1024 / 1024).toFixed(2)} MB, CSS ${(cssTotal / 1024).toFixed(1)} KB, largest JS ${(largestJs / 1024).toFixed(1)} KB`,
);

const failures = [];
if (jsTotal > limits.jsTotal)
  failures.push(`JS total exceeds ${limits.jsTotal / 1024 / 1024} MB`);
if (cssTotal > limits.cssTotal)
  failures.push(`CSS total exceeds ${limits.cssTotal / 1024} KB`);
if (largestJs > limits.largestJs)
  failures.push(`largest JS chunk exceeds ${limits.largestJs / 1024} KB`);
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
