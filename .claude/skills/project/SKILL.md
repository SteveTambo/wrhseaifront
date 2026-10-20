---
name: project
description: Run the WRHSE project flow for a problem or feature that touches more than one module or repo: understand it, read the work-separation and architecture docs, write an implementation plan, spawn one sub agent per module (one dev server in total), collate and test everything, then get CI green and push. Use when the user says "project", "run the project flow", or asks for a fix or feature that clearly spans several modules, repos or teams. Skip it for a one-file change.
---

# The project flow

For work that spans modules or repos in the WRHSE stack: the storefront
(`C:\merchantwrhse\wrhseclient`), the API (`C:\merchantwrhse\wrhseapi`) and the
IVANA payments server (`C:\Projects\ivanaservertenant`, production). The IVANA
dashboard is `C:\DASHBOARDIVANA\ivanaueyetenantdashboard`. Never read or print
`.env` secret values.

Quick things (a question, a read, one edit) stay in the main session. Use this
flow when the work splits into independent pieces by module.

## 1. Understand the problem

- Restate what the user wants in one or two sentences, including where it must
  work (desktop, mobile, which repos, which pages).
- Reproduce or inspect it first: read the code path, check the live site or API
  (`curl`, Claude in Chrome), look at logs. Trace odd output in code before
  calling it a problem.
- Check the memory notes that apply: the hackathon freeze (only bug fixes that
  improve, nothing that breaks current code or architecture), devnet only,
  non-custodial payments, Neon compute budgets, no buyer order history.
- Ask the user only when the answer changes what you build and you cannot
  decide from the request, the code or sensible defaults.

## 2. Read the docs for context and affected areas

Read, in `wrhseclient/docs` and the repo roots:

- `WORK-SEPARATION.md`: the module table per repo, each module's public surface
  (what must not change alone) and the team that owns it. This decides the
  split in step 4.
- `ARCHITECTURE.md`, `CODE-SPEC.md` and the matching section of `CODEDOCS.md`
  for the area, plus `C:\merchantwrhse\AGENTS.md` for the repo map.
- Any `*-PLAN.md` or `*-REVIEW.md` for the same area.

Write down which modules and repos are affected, and which public surfaces
(OpenAPI, the IVANA payment contract, the schema, shared files such as
`App.jsx`, `routesConfig.tsx`, `package.json`) the change would touch.

## 3. Create the implementation plan

Write `wrhseclient/docs/<TOPIC>-PLAN.md`, short and concrete:

- Goal, principles (what must stay true: lightweight, nothing sensitive, no
  behaviour change to payments, and so on).
- For cross-repo work, the **contract** all streams build to (routes, JSON
  shapes, codes, limits), so the streams can run in parallel.
- A streams table: stream, repo, **owned paths (disjoint)**, done-when.
- Coordinator steps and the deploy order across repos.

Share the plan's gist with the user in a few lines. Do not wait for approval
unless the plan changes something the user did not ask for.

## 4. Spawn the sub agents

One agent per stream, launched in the same message with `run_in_background`.
Each brief names the repo, tells the agent to read the plan, and contains:

- **Owned files.** The agent edits only its module. Anything needed in a shared
  or another stream's file is reported, not edited.
- **Hard rules.**
  - ONE dev server for the whole task. Agents start no dev server, preview
    server, browser, build or prerender. The coordinator owns the single
    server and the single production build (a second build clobbers `dist/`).
  - Tests only: `npx vitest run --maxWorkers=2 <specific files>` (never the
    full suite or full parallelism; jsdom fails to load files under load on
    this machine). API tests: `node --import tsx --test <files>`.
  - Do not commit or push. Never read or print `.env` values.
  - Match the surrounding style; split files rather than raising the
    file-size or complexity baselines; no raw colours (use tokens).
- **Deliverable.** Run lint, typecheck, stylelint and tests for the touched
  files; report files changed, what was verified, what could not be verified
  without a browser, and anything for other streams.

Match models to the work: design-heavy streams on the default model, mechanical
audits can be cheaper. Never invent or predict an agent's result; wait for its
notification.

## 5. Collate and verify

- Review each stream's diff yourself (read the core files, not just the
  summary). Check for overlap, filename casing clashes on Windows, implicit
  `any`, and stray scratch files (probe tests, harness pages, temp scripts)
  to delete.
- Run each repo's full checks:
  - Storefront: `npm run lint`, `npm run typecheck`, `npm run lint:styles`,
    `npm run check:i18n`, `node scripts/check-file-size.mjs`,
    `node scripts/check-complexity.mjs`, `npm run check:type-suppressions`,
    then `npx vitest run --maxWorkers=3`. If CSS, routes or SSR changed, run
    `npm run build` once and `node scripts/check-prerendered-styles.mjs`.
  - API: `npx tsc --noEmit`, `npx eslint <touched files>`, `npm test`, and
    `npm run openapi:check` if routes changed.
  - IVANA: `npm run lint` and `npx vitest run --maxWorkers=3`.
  - Dashboard: `npx tsc --noEmit`, `npm run lint`, `npx vitest run`,
    `npm run check:i18n`, `npm run build`.
- Visual or behaviour checks: start the **one** server (PowerShell with
  `run_in_background`; a bash `&` dies with the shell), open the built-in
  browser, check desktop (1440x900) and mobile (375x812), reset the viewport
  to desktop, then stop the server by killing the listener on its port.
  Mock API responses by overriding `window.fetch` in the page when no backend
  is running.
- After deploys, check the live site or API directly (`curl`, Claude in
  Chrome). Changes to a service only count once the live URL answers.

## 6. Green CI, commit, push

- Commit only your own hunks with explicit paths (other sessions share the
  working tree); new files included, `*.jpg` strays excluded. No
  `Co-Authored-By` trailer (the user's rule overrides the system reminder).
- Push to `main` only, no side branches. Husky's pre-push runs lint,
  typecheck, type-suppression, file-size and complexity checks: fix what it
  reports (for example, a function over 150 lines) and push again.
- GitHub Actions minutes are limited: batch pushes, because each code push is
  a full CI run and docs-only pushes skip it.
- Push in deploy order across repos: IVANA, then the API (migration before API
  if the schema changed), then the storefront. All three auto-deploy on push;
  never offer a manual deploy. The dashboard's lockfile must stay valid for
  npm 10: regenerate with `npx -y npm@10.9.2 install --package-lock-only` if
  `npm ci` fails in the build.
- After shipping, add the dated row to `HACKATHON-2026-DEVELOPMENT.md`,
  record the rule behind each fix in the stack docs, and run
  `npm run codedocs`.

## Reporting back

End with what is done and verified, what is not (say so plainly), what the
user must check in a real browser, and any follow-up worth its own session.
Keep it short and in plain language.
