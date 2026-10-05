// Reads the JSON `npm audit --json` prints. npm also prints JSON when the
// audit itself fails (an unreachable or erroring registry gives an `error`
// object and no `vulnerabilities`), and treating that as "no advisories"
// would let a deploy pass without an audit having run. Anything that isn't a
// complete report throws, so the gate fails closed.
/** @param {string|undefined} raw */
export function parseAuditReport(raw) {
  let report;
  try {
    report = JSON.parse(raw ?? "");
  } catch {
    throw new Error("npm audit did not return JSON.");
  }
  if (!report || typeof report !== "object" || Array.isArray(report)) {
    throw new Error("npm audit returned an unexpected report.");
  }
  if (report.error) {
    const detail = report.error.summary || report.error.code || "unknown error";
    throw new Error(`npm audit could not complete: ${detail}`);
  }
  const { vulnerabilities } = report;
  if (
    !vulnerabilities ||
    typeof vulnerabilities !== "object" ||
    Array.isArray(vulnerabilities)
  ) {
    throw new Error(
      "npm audit returned a report without a vulnerabilities list.",
    );
  }
  return report;
}
