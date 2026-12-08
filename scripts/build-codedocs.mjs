// Compiles CODEDOCS.md from the stack's own documents, so it cannot drift from
// them: `npm run codedocs`. The repository documents stay the source of truth;
// edit those, then run this. Each source file becomes one section, its headings
// moved two levels down (a `#` title becomes `###`), with a Source line naming
// the file. Headings inside code fences are left alone.
//
// Sibling checkouts are found next to this repository; set WRHSE_API_DIR,
// WRHSE_ADMIN_DIR, IVANA_DIR, IVANA_SDK_DIR or IVANA_EVM_SDK_DIR to point
// elsewhere.
import fs from "node:fs";
import path from "node:path";
import { format } from "prettier";

const root = process.cwd();
const sibling = (name, envName, fallback) =>
  process.env[envName] || fallback || path.resolve(root, "..", name);

const REPOS = {
  client: { dir: root, label: "merchantwrhse/wrhseclient" },
  api: {
    dir: sibling("wrhseapi", "WRHSE_API_DIR"),
    label: "merchantwrhse/wrhseapi",
  },
  admin: {
    dir: sibling("wrhseadmin", "WRHSE_ADMIN_DIR"),
    label: "merchantwrhse/wrhseadmin",
  },
  ivana: {
    dir: sibling(
      "ivanaservertenant",
      "IVANA_DIR",
      "C:/Projects/ivanaservertenant",
    ),
    label: "Projects/ivanaservertenant",
  },
  sdk: {
    dir: sibling(
      "ivana-checkout-sdk",
      "IVANA_SDK_DIR",
      "C:/Projects/ivana-checkout-sdk",
    ),
    label: "Projects/ivana-checkout-sdk",
  },
  evmSdk: {
    dir: sibling(
      "ivana-evm-checkout-sdk",
      "IVANA_EVM_SDK_DIR",
      "C:/Projects/ivana-evm-checkout-sdk",
    ),
    label: "Projects/ivana-evm-checkout-sdk",
  },
};

const GROUPS = [
  {
    title: "Architecture",
    sections: [["WRHSE API: architecture", "api", "docs/ARCHITECTURE.md"]],
  },
  {
    title: "Operations, rollback and recovery",
    sections: [["WRHSE API: operations", "api", "docs/OPERATIONS.md"]],
  },
  {
    title: "Code specs",
    sections: [
      ["WRHSE API: API spec", "api", "docs/API-SPEC.md"],
      ["WRHSE API: merchant MCP", "api", "docs/MERCHANT-MCP.md"],
      ["Storefront (wrhseclient): code spec", "client", "docs/CODE-SPEC.md"],
      ["Storefront (wrhseclient): Cinema", "client", "docs/CINEMA.md"],
      ["Admin (wrhseadmin): code spec", "admin", "docs/CODE-SPEC.md"],
      ["IVANA: payment contract v2", "ivana", "scripts/PAYMENT_CONTRACT_V2.md"],
      ["IVANA: merchant verification", "ivana", "MERCHANT-KYB.md"],
    ],
  },
  {
    title: "Team structure",
    sections: [
      ["Work separation: team split", "client", "docs/WORK-SEPARATION.md"],
    ],
  },
  {
    title: "Security",
    sections: [
      ["WRHSE API: security hardening", "api", "SECURITY-HARDENING.md"],
    ],
  },
  {
    title: "Repository guides",
    sections: [
      ["Storefront (wrhseclient)", "client", "README.md"],
      ["WRHSE API (wrhseapi)", "api", "README.md"],
      ["Admin (wrhseadmin)", "admin", "README.md"],
      ["IVANA payments server (ivanaservertenant)", "ivana", "README.md"],
      ["IVANA: testing", "ivana", "TESTING.md"],
      ["IVANA checkout SDK (@habix/ivana-checkout)", "sdk", "README.md"],
      [
        "IVANA EVM checkout SDK (@habix/ivana-evm-checkout)",
        "evmSdk",
        "README.md",
      ],
    ],
  },
];

const slug = (title) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, "")
    .trim()
    .replace(/ /g, "-");

function shiftHeadings(markdown, by = 2) {
  let fenced = false;
  return markdown
    .split("\n")
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
      if (fenced) return line;
      const match = /^(#{1,6})(\s.*)$/.exec(line);
      if (!match) return line;
      return `${"#".repeat(Math.min(6, match[1].length + by))}${match[2]}`;
    })
    .join("\n");
}

const missing = [];
const body = GROUPS.map((group) => {
  const sections = group.sections
    .map(([title, repoKey, file]) => {
      const repo = REPOS[repoKey];
      const full = path.join(repo.dir, file);
      if (!fs.existsSync(full)) {
        missing.push(full);
        return "";
      }
      const text = fs
        .readFileSync(full, "utf8")
        .replaceAll("\r\n", "\n")
        .trim();
      return `### ${title}\n\n_Source: \`${repo.label}/${file}\`_\n\n${shiftHeadings(text)}\n`;
    })
    .filter(Boolean)
    .join("\n");
  return `## ${group.title}\n\n${sections}`;
}).join("\n---\n\n");

if (missing.length) {
  console.error(`Missing source documents:\n${missing.join("\n")}`);
  process.exit(1);
}

const contents = GROUPS.map(
  (group) =>
    `- [${group.title}](#${slug(group.title)})\n${group.sections
      .map(([title]) => `  - [${title}](#${slug(title)})`)
      .join("\n")}`,
).join("\n");

const today = new Date().toISOString().slice(0, 10);
const output = `# WRHSE stack code documentation

Every architecture, operations, spec, security and repository document for the WRHSE stack, in one file: the storefront (wrhseclient), the API (wrhseapi), the admin panel (wrhseadmin), the IVANA payments server (ivanaservertenant) and both IVANA checkout SDKs.

Compiled ${today} by \`npm run codedocs\` from the repositories' own documents, which remain the source of truth: edit those, then run it again. Relative links inside a section point into that section's repository.

## Contents

${contents}

---

${body}`;

fs.writeFileSync(
  "CODEDOCS.md",
  await format(output, { filepath: "CODEDOCS.md" }),
);
console.log(
  `CODEDOCS.md written: ${GROUPS.reduce((n, g) => n + g.sections.length, 0)} sections.`,
);
