/**
 * Apply the SQL files in db/ to the database in DATABASE_URL.
 *
 * Exists so no separate Postgres client is needed: psql is not installed with
 * Windows by default, and asking someone to install it just to create four tables
 * is a poor trade. Run it with:
 *
 *   node scripts/migrate.mjs
 *
 * DATABASE_URL is read from the environment, or from .env.local if present. Files
 * run in filename order and every one is written to be safe to re-apply, so
 * running this repeatedly is harmless — it will not wipe prices or LearnWorlds
 * ids that have already been set.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const root = path.resolve(import.meta.dirname, "..");

/** Minimal .env.local reader — avoids adding a dependency for one variable. */
function loadEnvLocal() {
  const file = path.join(root, ".env.local");
  if (!existsSync(file)) return;

  // Strip a leading byte-order mark. PowerShell's Out-File and Notepad both write
  // one by default on Windows, and without this the first key would be read as
  // "﻿DATABASE_URL" and silently ignored — the file would look correct while
  // having no effect.
  const contents = readFileSync(file, "utf8").replace(/^﻿/, "");

  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    // Strip one layer of surrounding quotes, as .env files conventionally use.
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvLocal();

const url = process.env.DATABASE_URL?.trim();

if (!url) {
  console.error(
    [
      "",
      "DATABASE_URL is not set.",
      "",
      "  1. Create a project at https://neon.tech (or Supabase)",
      "  2. Copy the connection string — it ends with ?sslmode=require",
      "  3. Put it in .env.local as:",
      "",
      '     DATABASE_URL="postgresql://user:pass@host/db?sslmode=require"',
      "",
      "  4. Run this again:  node scripts/migrate.mjs",
      "",
    ].join("\n")
  );
  process.exit(1);
}

const files = readdirSync(path.join(root, "db"))
  .filter((name) => name.endsWith(".sql"))
  .sort();

if (files.length === 0) {
  console.error("No .sql files found in db/");
  process.exit(1);
}

// Never print the URL: it contains the password. Only the host is shown, which is
// enough to confirm the right database is being targeted.
let host = "unknown";
try {
  host = new URL(url).host;
} catch {
  console.error("DATABASE_URL is not a valid connection string.");
  process.exit(1);
}

// TLS is set explicitly below and `sslmode` is stripped from the URL, for the same
// reason as in src/server/db.ts: `sslmode=require` is scheduled to stop verifying
// certificates in pg v9, so relying on it would weaken this connection on a routine
// dependency upgrade. Verifying by explicit option keeps it strict, and avoids the
// deprecation warning.
const isLocal = /localhost|127\.0\.0\.1/.test(url);
let connectionString = url;
if (!isLocal) {
  try {
    const parsed = new URL(url);
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("channel_binding");
    connectionString = parsed.toString();
  } catch {
    // Keep the string as given; the explicit ssl option still applies.
  }
}

const client = new pg.Client({
  connectionString,
  ssl: isLocal ? undefined : { rejectUnauthorized: true },
});

console.log(`\nApplying ${files.length} migration(s) to ${host}\n`);

try {
  await client.connect();
} catch (error) {
  console.error(`Could not connect to ${host}: ${error.message}`);
  console.error("Check the connection string, and that ?sslmode=require is present.");
  process.exit(1);
}

try {
  for (const name of files) {
    const sql = readFileSync(path.join(root, "db", name), "utf8");
    process.stdout.write(`  ${name} … `);
    // Each file runs in its own transaction, so a failure leaves the database in
    // its previous state rather than half-migrated.
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("COMMIT");
      console.log("ok");
    } catch (error) {
      await client.query("ROLLBACK");
      console.log("FAILED");
      throw error;
    }
  }

  // Report the resulting state, so the outcome is verified rather than assumed.
  const { rows: tables } = await client.query(
    `SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' ORDER BY table_name`
  );
  const { rows: counts } = await client.query(
    `SELECT
       (SELECT count(*) FROM courses) AS courses,
       (SELECT count(*) FROM courses WHERE approved_price_kobo IS NOT NULL) AS priced,
       (SELECT count(*) FROM courses WHERE lms_course_id IS NOT NULL) AS mapped,
       (SELECT count(*) FROM insight_documents) AS insights`
  );

  console.log(`\nTables: ${tables.map((t) => t.table_name).join(", ")}`);
  console.log(
    `Courses: ${counts[0].courses} seeded, ${counts[0].priced} with an approved price, ${counts[0].mapped} linked to LearnWorlds`
  );
  console.log(`Insight documents: ${counts[0].insights}`);
  console.log("\nDone.\n");
} catch (error) {
  console.error(`\nMigration failed: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await client.end();
}
