import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { query, queryOne, transaction } from "@/server/db";

/**
 * Administrator authentication.
 *
 * Real accounts, not a shared password. The first visit to /admin runs a one-time
 * setup that creates the initial administrator; once one exists the setup route is
 * closed permanently, because `setupNeeded()` is false and every entry point
 * checks it.
 *
 * Design notes that matter:
 *   - passwords are hashed with scrypt from node:crypto — deliberately slow, and
 *     no native dependency to break a Vercel build
 *   - only a SHA-256 of each session token is stored, so this database being read
 *     does not yield a usable session
 *   - comparisons are timing-safe, so neither a password nor a token can be
 *     recovered one byte at a time by measuring responses
 */

export const SESSION_COOKIE = "aibt_admin_session";
const SESSION_TTL_HOURS = 12;
export const MIN_PASSWORD_LENGTH = 12;

// ~100ms per hash on typical hardware: slow enough to make offline guessing
// expensive, fast enough for a sign-in.
const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface AdminUser {
  id: number;
  email: string;
  full_name: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  // Parameters are stored alongside the hash so they can be raised later without
  // invalidating existing passwords.
  return [
    "scrypt",
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString("base64"),
    derived.toString("base64"),
  ].join("$");
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) {
    return false;
  }

  let salt: Buffer;
  let expected: Buffer;
  try {
    salt = Buffer.from(parts[4], "base64");
    expected = Buffer.from(parts[5], "base64");
  } catch {
    return false;
  }

  let derived: Buffer;
  try {
    derived = crypto.scryptSync(password, salt, expected.length, { N: n, r, p });
  } catch {
    return false;
  }

  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

/** Reject passwords that would undermine the whole gate. */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > 200) return "That password is too long.";
  if (/^\s|\s$/.test(password)) return "Remove leading or trailing spaces.";
  return null;
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Whether first-run setup is still open.
 *
 * True only while no administrator exists. This single condition is what closes
 * the setup route for good — there is no flag to reset and no URL that reopens it.
 */
export async function setupNeeded(): Promise<boolean> {
  const row = await queryOne<{ count: number }>(
    `SELECT count(*)::int AS count FROM admin_users`
  );
  return (row?.count ?? 0) === 0;
}

/**
 * Create the first administrator.
 *
 * Guarded twice: the count is re-checked inside the transaction, and the unique
 * index on the email is the final authority. Two people submitting the setup form
 * at the same moment cannot both succeed.
 */
export async function createFirstAdmin(input: {
  email: string;
  fullName: string;
  password: string;
}): Promise<{ ok: true; user: AdminUser } | { ok: false; error: string }> {
  const problem = passwordProblem(input.password);
  if (problem) return { ok: false, error: problem };

  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();

  if (!EMAIL_PATTERN.test(email) || email.length > 200) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (fullName.length < 2 || fullName.length > 120) {
    return { ok: false, error: "Enter your full name." };
  }

  const passwordHash = hashPassword(input.password);

  try {
    const user = await transaction(async (client) => {
      const existing = await client.query<{ count: string }>(
        `SELECT count(*) AS count FROM admin_users`
      );
      if (Number(existing.rows[0].count) > 0) {
        throw new Error("SETUP_CLOSED");
      }
      const created = await client.query<AdminUser>(
        `INSERT INTO admin_users (email, full_name, password_hash)
              VALUES ($1, $2, $3)
           RETURNING id, email, full_name`,
        [email, fullName, passwordHash]
      );
      return created.rows[0];
    });
    return { ok: true, user };
  } catch (error) {
    if (error instanceof Error && error.message === "SETUP_CLOSED") {
      return { ok: false, error: "Setup has already been completed. Sign in instead." };
    }
    return { ok: false, error: "Could not create the account." };
  }
}

/**
 * Verify credentials.
 *
 * The same message is returned for an unknown email and a wrong password, so the
 * form cannot be used to discover which addresses have accounts. A lockout applies
 * after repeated failures.
 */
export async function signIn(
  email: string,
  password: string
): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const generic = "Email or password is incorrect.";
  const normalised = email.trim().toLowerCase();

  const user = await queryOne<{
    id: number;
    password_hash: string;
    failed_attempts: number;
    locked_until: Date | null;
  }>(
    `SELECT id, password_hash, failed_attempts, locked_until
       FROM admin_users WHERE lower(email) = $1`,
    [normalised]
  );

  if (!user) {
    // Spend comparable time to a real verification, so a missing account is not
    // detectable from how quickly the answer comes back.
    hashPassword(password);
    return { ok: false, error: generic };
  }

  if (user.locked_until && user.locked_until > new Date()) {
    return { ok: false, error: "Too many failed attempts. Try again in a few minutes." };
  }

  if (!verifyPassword(password, user.password_hash)) {
    const attempts = user.failed_attempts + 1;
    // Lock for 15 minutes after 5 consecutive failures.
    const lockUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60_000) : null;
    await query(
      `UPDATE admin_users SET failed_attempts = $2, locked_until = $3 WHERE id = $1`,
      [user.id, attempts, lockUntil]
    );
    return { ok: false, error: generic };
  }

  await query(
    `UPDATE admin_users
        SET failed_attempts = 0, locked_until = NULL, last_login_at = now()
      WHERE id = $1`,
    [user.id]
  );

  return { ok: true, token: await startSession(user.id) };
}

/** Issue a session, used by sign-in and by setup so it signs the creator in. */
export async function startSession(userId: number): Promise<string> {
  const token = crypto.randomBytes(32).toString("base64url");
  await query(
    `INSERT INTO admin_sessions (token_hash, admin_user_id, expires_at)
          VALUES ($1, $2, $3)`,
    [hashToken(token), userId, new Date(Date.now() + SESSION_TTL_HOURS * 3_600_000)]
  );
  return token;
}

/**
 * The authoritative session check, run server-side on every admin request.
 *
 * Middleware only checks that a cookie is present, which is a cheap filter it can
 * apply at the edge. This is what actually decides, because only here can the
 * token be matched against the database and its expiry and revocation be seen.
 */
export async function currentAdmin(): Promise<AdminUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  return queryOne<AdminUser>(
    `SELECT u.id, u.email, u.full_name
       FROM admin_sessions s
       JOIN admin_users u ON u.id = s.admin_user_id
      WHERE s.token_hash = $1
        AND s.revoked_at IS NULL
        AND s.expires_at > now()`,
    [hashToken(token)]
  );
}

export async function signOutCurrent(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await query(
      `UPDATE admin_sessions SET revoked_at = now()
        WHERE token_hash = $1 AND revoked_at IS NULL`,
      [hashToken(token)]
    );
  }
  store.delete(SESSION_COOKIE);
}

/** Cookie options. httpOnly keeps the token away from any script on the page. */
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_HOURS * 3600,
  };
}
