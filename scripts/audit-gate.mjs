// CI dependency audit gate (`npm run audit:ci`). It prints the full report and
// fails on high or critical advisories outside ACCEPTED. Moderate and low never
// fail.
import { execSync } from "node:child_process";
import { verifyBracesMitigation } from "./patch-braces.mjs";
import { parseAuditReport } from "./audit-report.mjs";

// This is a locally patched advisory, not an unmitigated exception. Fail closed
// if install scripts were bypassed or a dependency upgrade invalidated the patch.
verifyBracesMitigation();

const SOLANA =
  "The advisory is in bigint-buffer, a transitive dependency of the supported Solana checkout stack.";
const DEV_TOOLING =
  "Advisories affect the development server, test runner and coverage provider; these dependencies are not " +
  "included in the static build or Worker.";

// Key exceptions by advisory ID; unreviewed high/critical findings still block CI.
const ACCEPTED = new Map([
  ["GHSA-3gc7-fjrx-p6mg", SOLANA],
  ["GHSA-c27g-q93r-2cwf", DEV_TOOLING],
  ["GHSA-fx2h-pf6j-xcff", DEV_TOOLING],
  ["GHSA-5xrq-8626-4rwp", DEV_TOOLING],
  [
    "GHSA-vfj7-8cjw-p6xm",
    "Locally mitigated by scripts/patch-braces.mjs; the depth guard is covered by regression tests.",
  ],
]);

let raw;
try {
  raw = execSync("npm audit --json", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
} catch (err) {
  // npm audit exits non-zero whenever it finds anything; the JSON is still on stdout.
  raw = err.stdout;
}

let report;
try {
  report = parseAuditReport(raw);
} catch (error) {
  console.error(`Audit failed closed: ${error.message}`);
  process.exit(1);
}
const vulnerabilities = Object.values(report.vulnerabilities);
const advisories = (v) => v.via.filter((via) => typeof via === "object");
const title = (v) => advisories(v)[0]?.title || `via ${v.via.join(", ")}`;
const isAccepted = (v, seen = new Set()) => {
  if (seen.has(v.name)) return true;
  seen.add(v.name);

  const entries = advisories(v).filter((via) =>
    ["high", "critical"].includes(via.severity),
  );
  if (entries.some((via) => !ACCEPTED.has(via.url?.split("/").pop())))
    return false;

  return v.via
    .filter((via) => typeof via === "string")
    .every((name) => {
      const dependency = vulnerabilities.find(
        (candidate) => candidate.name === name,
      );
      return (
        !dependency ||
        !["high", "critical"].includes(dependency.severity) ||
        isAccepted(dependency, seen)
      );
    });
};

for (const v of vulnerabilities) {
  const note = isAccepted(v) ? " (accepted)" : "";
  console.log(`${v.severity.padEnd(9)} ${v.name}${note}: ${title(v)}`);
}
console.log(
  "GHSA-vfj7-8cjw-p6xm: local depth guards and adversarial regression probes verified.",
);

const blocking = vulnerabilities.filter(
  (v) => ["high", "critical"].includes(v.severity) && !isAccepted(v),
);

if (blocking.length) {
  console.error(
    `\n${blocking.length} high/critical advisor${blocking.length === 1 ? "y" : "ies"} outside the accepted list:`,
  );
  for (const v of blocking) console.error(`  ${v.severity}: ${v.name}`);
  process.exit(1);
}

console.log(
  `\n${vulnerabilities.length} advisories in total; none high or critical outside the accepted list.`,
);
