// CI's dependency-audit gate (`npm run audit:ci`).
//
// Plain `npm audit --audit-level=...` can't be the gate: some advisories
// have no acceptable fix, so CI would be red on every commit, and a gate
// that is always red gets ignored or switched off.
//
// So this prints the full report, and fails only on a high or critical
// advisory that is NOT in ACCEPTED. Each entry says why it's accepted.
// Remove one once its fix is real, and the gate covers it again.
// Moderate and low advisories are reported but never fail the build.
import { execSync } from "node:child_process";

const SOLANA =
  "bigint-buffer has no patched release, and npm's only suggested fix is @solana/spl-token 0.1.8, a 2021 " +
  "version. Same accepted set as ivanaservertenant's CI.";
const DEV_TOOLING =
  "Advisories against the dev server and the test runner (and, transitively, the coverage provider, which " +
  "npm reports separately though it is the same vitest advisory). None of them ship: users get the static " +
  "build and the Worker. Clearing them means moving to a newer vite / vitest major (currently vite 6 / vitest 2), " +
  "which Dependabot will open as its own PR.";

// Pin exceptions to the advisory rather than the package. A future advisory
// in an already-reviewed package must still stop the gate for review.
const ACCEPTED = new Map([
  ["GHSA-3gc7-fjrx-p6mg", SOLANA],
  ["GHSA-c27g-q93r-2cwf", DEV_TOOLING],
  ["GHSA-fx2h-pf6j-xcff", DEV_TOOLING],
  ["GHSA-5xrq-8626-4rwp", DEV_TOOLING],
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

const vulnerabilities = Object.values(JSON.parse(raw).vulnerabilities || {});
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
