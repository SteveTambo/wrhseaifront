import { describe, expect, it } from "vitest";
import { parseAuditReport } from "../../scripts/audit-report.mjs";

describe("parseAuditReport", () => {
  it("accepts a report, with or without advisories", () => {
    expect(
      parseAuditReport(JSON.stringify({ vulnerabilities: {} })).vulnerabilities,
    ).toEqual({});
    expect(
      parseAuditReport(
        JSON.stringify({
          vulnerabilities: { a: { name: "a", severity: "low" } },
        }),
      ).vulnerabilities.a.name,
    ).toBe("a");
  });

  it("refuses an npm error instead of reading it as zero advisories", () => {
    const failure = JSON.stringify({
      message: "audit endpoint returned an error",
      error: {
        code: "ENOAUDIT",
        summary: "Your configured registry does not support audit requests",
      },
    });
    expect(() => parseAuditReport(failure)).toThrow(
      /could not complete.*registry/,
    );
  });

  it("refuses output that is not a complete report", () => {
    for (const raw of [
      "",
      "not json",
      "null",
      "[]",
      "{}",
      '{"vulnerabilities":null}',
      '{"vulnerabilities":[]}',
    ]) {
      expect(() => parseAuditReport(raw)).toThrow();
    }
  });
});
