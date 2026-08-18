import "server-only";
import { Pool, types, type PoolClient, type QueryResultRow } from "pg";
import { env } from "@/server/env";

// int8 columns (BIGSERIAL ids, kobo amounts) arrive as strings by default,
// because a 64-bit integer can exceed JavaScript's safe range. Ours cannot —
// ids and kobo amounts sit far below 2^53 — and leaving them as strings invites
// bugs like "500" + 100 or a failed === comparison on an id. Parsing here keeps
// arithmetic and equality honest across the whole codebase.
types.setTypeParser(types.builtins.INT8, (value) => Number.parseInt(value, 10));

/**
 * Postgres access.
 *
 * Every query in this codebase goes through `query` or `transaction` with
 * parameters passed separately ($1, $2 …). String interpolation into SQL is never
 * used, so there is no path for SQL injection even from a hostile webhook body.
 *
 * The pool is cached on globalThis because serverless invocations reuse the
 * module scope: without this, each cold-ish request would open new connections
 * and exhaust the database's connection limit under load.
 */
const globalForPg = globalThis as unknown as { aibtPgPool?: Pool };

export function getPool(): Pool {
  if (!env.databaseUrl) {
    throw new Error("DATABASE_URL is not configured");
  }

  if (!globalForPg.aibtPgPool) {
    globalForPg.aibtPgPool = new Pool({
      connectionString: env.databaseUrl,
      // Hosted Postgres (Neon, Supabase) requires TLS. Kept on unless the URL is
      // an explicitly local database.
      ssl: /localhost|127\.0\.0\.1/.test(env.databaseUrl)
        ? undefined
        : { rejectUnauthorized: true },
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }

  return globalForPg.aibtPgPool;
}

export async function query<T extends QueryResultRow>(
  sql: string,
  params: readonly unknown[] = []
): Promise<T[]> {
  const result = await getPool().query<T>(sql, params as unknown[]);
  return result.rows;
}

export async function queryOne<T extends QueryResultRow>(
  sql: string,
  params: readonly unknown[] = []
): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

/**
 * Run work in a single transaction.
 *
 * Used where a group of writes must not be observable half-done — recording a
 * payment as paid and creating its enrolment rows, for instance. On any error the
 * transaction rolls back, so a failure cannot leave a payment marked settled with
 * no enrolment to act on.
 */
export async function transaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/** True when a Postgres error is a unique-constraint violation. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === "23505"
  );
}
