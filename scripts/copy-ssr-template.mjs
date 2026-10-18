import {
  copyFileSync,
  existsSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { buildRouteHeadTable } from "./route-styles.mjs";

const source = path.resolve("dist/index.html");
const target = path.resolve("dist/ssr-template.html");

if (!existsSync(source)) {
  throw new Error(
    "SSR template copy requires dist/index.html. Run after the client build.",
  );
}

copyFileSync(source, target);

// Per-page stylesheet links for server-rendered HTML (see route-styles.mjs).
// Without them every page paints unstyled until its route chunk's CSS arrives,
// so a missing manifest fails the build instead of shipping that.
const manifestDir = path.resolve("dist/.vite");
const manifestPath = path.join(manifestDir, "manifest.json");
if (!existsSync(manifestPath)) {
  throw new Error("copy-ssr-template: dist/.vite/manifest.json not found");
}
const manifest = JSON.parse(readFileSync(manifestPath, "utf-8"));
writeFileSync(
  path.resolve("dist/route-head.json"),
  `${JSON.stringify(buildRouteHeadTable(manifest))}\n`,
);
// Build-only metadata; not something to serve.
rmSync(manifestDir, { recursive: true, force: true });
