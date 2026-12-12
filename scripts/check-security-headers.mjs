import fs from "node:fs/promises";
import path from "node:path";
import { SECURITY_HEADERS } from "../src/lib/securityHeaders.js";

const root = path.resolve(import.meta.dirname, "..");
const staticHeadersPath = path.join(root, "public", "_headers");
const securityTxtPath = path.join(
  root,
  "public",
  ".well-known",
  "security.txt",
);
const workerPath = path.join(root, "worker", "index.js");
const generatedHeadersPath = path.join(root, "dist", "_headers");
const generatedSecurityTxtPath = path.join(
  root,
  "dist",
  ".well-known",
  "security.txt",
);
const source = await fs.readFile(staticHeadersPath, "utf8");
const worker = await fs.readFile(workerPath, "utf8");
const securityTxt = await fs.readFile(securityTxtPath, "utf8").catch(() => "");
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
if (!securityTxt) {
  errors.push("public/.well-known/security.txt is missing or empty");
} else {
  const fields = Object.fromEntries(
    securityTxt
      .split(/\r?\n/)
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const separator = line.indexOf(":");
        return separator < 0
          ? ["", ""]
          : [line.slice(0, separator), line.slice(separator + 1).trim()];
      }),
  );
  const expires = Date.parse(fields.Expires || "");
  const remaining = expires - Date.now();
  if (fields.Contact !== "https://www.wrhse.top/contact")
    errors.push("security.txt Contact must point to the public contact page");
  if (fields.Canonical !== "https://www.wrhse.top/.well-known/security.txt") {
    errors.push("security.txt Canonical must match its public URL");
  }
  if (!Number.isFinite(expires) || remaining <= 0 || remaining > 366 * 86400000)
    errors.push("security.txt Expires must be a future date within one year");
}
const staticSecurityBlock = source.slice(source.lastIndexOf("\n/*"));
if (
  !staticSecurityBlock.includes(
    "Content-Security-Policy: " + SECURITY_HEADERS["Content-Security-Policy"],
  )
) {
  errors.push(
    "public/_headers must apply the shared security headers to security.txt",
  );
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
  const generatedSecurityTxt = await fs.readFile(
    generatedSecurityTxtPath,
    "utf8",
  );
  if (generatedSecurityTxt !== securityTxt)
    errors.push("dist/.well-known/security.txt does not match the public file");
} catch (error) {
  if (error.code === "ENOENT") {
    try {
      await fs.access(generatedHeadersPath);
      errors.push(
        "dist is missing security.txt or _headers; rebuild before deploy",
      );
    } catch (distError) {
      if (distError.code !== "ENOENT") throw distError;
    }
  } else {
    throw error;
  }
}
if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log(
    "Security headers are synchronized across static and Worker responses.",
  );
}
