// Neon-to-Neon migration helper. Run from a repo that has `pg` installed
// (wrhseapi or ivanaservertenant) so the module resolves from the cwd.
//
//   node migrate.mjs compare <envFile> <FROM_KEY> <TO_KEY>
//   node migrate.mjs dump    <envFile> <FROM_KEY> <outFile>
//   node migrate.mjs restore <envFile> <TO_KEY>   <dumpFile>
//   node migrate.mjs verify  <envFile> <FROM_KEY> <TO_KEY>
//
// URLs are read from the env file and never printed. Only hostnames are shown.
import fs from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";

const require = createRequire(`${process.cwd()}/`);
const pg = require("pg");

const PG_BIN =
  process.env.PG18_BIN || "C:/Program Files/PostgreSQL/18/bin";
const [, , cmd, envFile, a, b] = process.argv;

function readEnv(file) {
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (m) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = readEnv(envFile);
const url = (key) => {
  if (!env[key]) throw new Error(`${key} is not set in ${envFile}`);
  return env[key];
};
const host = (key) => new URL(url(key)).hostname;
const client = (key) =>
  new pg.Client({
    connectionString: url(key),
    ssl: { rejectUnauthorized: false },
  });

async function snapshot(key) {
  const db = client(key);
  await db.connect();
  const q = async (sql) => (await db.query(sql)).rows;
  const tables = (
    await q(
      `select table_name from information_schema.tables
       where table_schema='public' and table_type='BASE TABLE' order by 1`,
    )
  ).map((r) => r.table_name);
  const rows = {};
  for (const t of tables)
    rows[t] = Number((await q(`select count(*) n from "${t}"`))[0].n);
  const one = async (sql) => Number((await q(sql))[0].n);
  const result = {
    host: host(key),
    version: (await q("show server_version"))[0].server_version,
    extensions: (await q("select extname from pg_extension order by 1")).map(
      (r) => r.extname,
    ),
    tables: tables.length,
    rows,
    totalRows: Object.values(rows).reduce((x, y) => x + y, 0),
    indexes: await one(
      `select count(*) n from pg_indexes where schemaname='public'`,
    ),
    constraints: await one(
      `select count(*) n from pg_constraint k join pg_namespace s
       on s.oid=k.connamespace where s.nspname='public'`,
    ),
    enums: await one(
      `select count(*) n from pg_type t join pg_namespace s
       on s.oid=t.typnamespace where s.nspname='public' and t.typtype='e'`,
    ),
    migrations: await db
      .query("select count(*) n from _prisma_migrations")
      .then((r) => Number(r.rows[0].n))
      .catch(() => null),
  };
  await db.end();
  return result;
}

const summary = ({ rows, ...rest }) => rest;

if (cmd === "compare" || cmd === "verify") {
  const [from, to] = await Promise.all([snapshot(a), snapshot(b)]);
  console.table([
    { side: `from ${from.host}`, ...summary(from), extensions: from.extensions.join(",") },
    { side: `to ${to.host}`, ...summary(to), extensions: to.extensions.join(",") },
  ]);
  const names = Object.keys({ ...from.rows, ...to.rows }).sort();
  const differing = names.filter((n) => from.rows[n] !== to.rows[n]);
  if (cmd === "compare") {
    console.table(
      names
        .filter((n) => from.rows[n] || to.rows[n])
        .map((n) => ({ table: n, from: from.rows[n] ?? "-", to: to.rows[n] ?? "-" })),
    );
    console.log(
      "The side with the data is the source. If both have data, STOP and ask.",
    );
  } else {
    const same =
      !differing.length &&
      ["tables", "indexes", "constraints", "enums", "migrations"].every(
        (k) => from[k] === to[k],
      );
    console.log(same ? "VERIFIED: counts match." : `MISMATCH: ${differing.join(", ") || "schema objects differ"}`);
    process.exitCode = same ? 0 : 1;
  }
} else if (cmd === "dump") {
  const r = spawnSync(
    `${PG_BIN}/pg_dump.exe`,
    ["--format=custom", "--no-owner", "--no-acl", "--file", b, "--dbname", url(a)],
    { encoding: "utf8" },
  );
  console.log("pg_dump exit", r.status);
  if (r.status) console.log(r.stderr.slice(-1500));
  process.exitCode = r.status ?? 1;
} else if (cmd === "restore") {
  const db = client(a);
  await db.connect();
  const n = Number(
    (
      await db.query(
        `select count(*) n from information_schema.tables where table_schema='public'`,
      )
    ).rows[0].n,
  );
  if (n !== 0) {
    console.log(`ABORT: target public schema already has ${n} tables.`);
    process.exit(1);
  }
  await db.query("create extension if not exists pgcrypto");
  await db.end();
  const r = spawnSync(
    `${PG_BIN}/pg_restore.exe`,
    [
      "--schema=public",
      "--no-owner",
      "--no-acl",
      "--single-transaction",
      "--exit-on-error",
      "--dbname",
      url(a),
      b,
    ],
    { encoding: "utf8" },
  );
  console.log("pg_restore exit", r.status);
  if (r.status) console.log(r.stderr.slice(-1500));
  process.exitCode = r.status ?? 1;
} else {
  console.log(
    "usage: compare|verify <envFile> <FROM_KEY> <TO_KEY>; dump <envFile> <FROM_KEY> <outFile>; restore <envFile> <TO_KEY> <dumpFile>",
  );
  process.exitCode = 2;
}
