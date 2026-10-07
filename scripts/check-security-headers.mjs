import fs from "node:fs/promises";
import path from "node:path";
import { SECURITY_HEADERS } from "../src/lib/securityHeaders.js";

const root = path.resolve(import.meta.dirname, "..");
const staticHeadersPath = path.join(root, "public", "_headers");
const workerPath = path.join(root, "worker", "index.js");
const generatedHeadersPath = path.join(root, "dist", "_headers");
const source = await fs.readFile(staticHeadersPath, "utf8");
const worker = await fs.readFile(workerPath, "utf8");
const errors = [];

for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
  const expected = `${name}: ${value}`;
  if (!source.includes(expected))
    errors.push(`public/_headers is missing ${expected}`);
}
if (
  !source.includes(
    "Strict-Transport-Security: max-age=15552000; includeSubDomains",
  )
) {
  errors.push("public/_headers is missing the production HSTS policy");
}
if (
  !worker.includes(
    'import { applySecurityHeaders } from "../src/lib/securityHeaders.js"',
  )
) {
  errors.push(
    "worker/index.js must import applySecurityHeaders from the shared header module",
  );
}
if (!worker.includes("return applySecurityHeaders(")) {
  errors.push(
    "worker/index.js must apply shared headers to every response path",
  );
}
try {
  const generated = await fs.readFile(generatedHeadersPath, "utf8");
  if (generated !== source)
    errors.push(
      "dist/_headers does not match public/_headers; rebuild before deploy",
    );
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log(
    "Security headers are synchronized across static and Worker responses.",
  );
}
