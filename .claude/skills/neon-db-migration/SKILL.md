---
name: neon-db-migration
description: Back up a WRHSE or IVANA Neon database and copy it into a new, empty Neon database with PostgreSQL 18 tools, then verify the copy. Use when the user asks to back up, migrate, move or clone wrhseapi's or ivanaservertenant's database to a new Neon project, or mentions .env.migration.
---

# Neon database migration (backup, restore, verify)

Copies one Neon Postgres database into a new empty one. It does **not** switch
the app over; that is a separate, user-run step.

## Rules

- Never print, echo or quote a connection string or password. Show hostnames only.
  `migrate.mjs` reads the env file itself and never prints URLs.
- Use the **PostgreSQL 18** client tools (`C:/Program Files/PostgreSQL/18/bin`;
  override with `PG18_BIN`). Both Neon servers were 18.x. Do not use Docker.
- Direct (non-pooled) URLs only for dump and restore.
- Never write to the source. Never restore into a database that already has
  tables; the script aborts if `public` is not empty.
- Local dev `.env` files point at production Neon. Treat every URL as live.

## Env files

`.env.migration` sits in the repo (`wrhseapi/` or `ivanaservertenant/`):

| Repo | File keys |
| ---- | --------- |
| wrhseapi | `DIRECT_DATABASE_URL` (current), `SOURCE_DATABASE_URL_DIRECT` / `_POOL` |
| ivanaservertenant | `SOURCE_URL`, `TARGET_URL` |

**Labels can lie.** In wrhseapi's file the key named `SOURCE_*` was the new, empty
database and `DIRECT_DATABASE_URL` held the data. Decide direction by evidence,
not by key names (step 1). If both sides have data, stop and ask.

## Steps

Run from the repo directory (so `pg` resolves). `S` is this skill's folder,
`C:/merchantwrhse/wrhseclient/.claude/skills/neon-db-migration`.

1. **Compare, read-only.** The side with tables and rows is the source; the empty
   side is the target.

   ```powershell
   node "$S/migrate.mjs" compare .env.migration <KEY_A> <KEY_B>
   ```

2. **Back up the source** to a dated folder under `~/Backups` (custom format):

   ```powershell
   node "$S/migrate.mjs" dump .env.migration <SOURCE_KEY> "$HOME/Backups/<name>-<date>/<name>.dump"
   ```

3. **Restore** the `public` schema into the empty target. It creates `pgcrypto`
   first, then runs `pg_restore --schema=public --no-owner --no-acl
   --single-transaction --exit-on-error`, so a failure leaves the target empty.

   ```powershell
   node "$S/migrate.mjs" restore .env.migration <TARGET_KEY> "$HOME/Backups/<name>-<date>/<name>.dump"
   ```

4. **Verify.** Tables, every table's row count, indexes, constraints, enums and
   `_prisma_migrations` count must match. Exit code 1 on any mismatch.

   ```powershell
   node "$S/migrate.mjs" verify .env.migration <SOURCE_KEY> <TARGET_KEY>
   ```

5. Report: backup path and size, the verify table, and the caveats below. Then
   stop; do not change `.env` or Render.

## Known behavior

- Only `public` is copied. Neon's `neon_auth` schema and the `pg_session_jwt`
  extension are managed by Neon and are deliberately left out. Check nothing in
  the app reads `neon_auth` before cutover.
- The dump is a snapshot. Writes made to the source afterwards (orders, signups)
  are not in the copy. For a real cutover, take a fresh dump right before
  switching, restoring into a freshly emptied target.
- Neon free plans have a compute-hour budget per project (see the
  `wrhse-neon-compute-budget` and `ivana-neon-compute-budget` memories): the new
  project's plan and its 5-minute suspend behavior matter once traffic moves.
- `docs/OPERATIONS.md` section 3 and 4 cover migrations and restore for WRHSE.
  Render does not run migrations; the copy already carries `_prisma_migrations`.

## Cutover (only if the user asks; list steps first, they run it)

Update `DATABASE_URL` (pooled) and `DIRECT_DATABASE_URL` (direct) on the Render
service and in the local `.env`, redeploy, confirm `/health`, run
`npx prisma migrate status`, and keep the old database untouched for rollback.
