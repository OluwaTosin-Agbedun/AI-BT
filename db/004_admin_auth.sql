-- AIBT administrator accounts and sessions.
--
-- Apply with:  node scripts/migrate.mjs
-- Safe to re-run.
--
-- Replaces the shared-password gate. /admin runs a one-time setup that creates
-- the first administrator and then closes itself permanently: the setup route is
-- available only while this table is empty, so it cannot be reopened by visiting
-- a URL, and there is no window in which a second stranger can claim the account.

CREATE TABLE IF NOT EXISTS admin_users (
  id              BIGSERIAL   PRIMARY KEY,
  email           TEXT        NOT NULL,
  full_name       TEXT        NOT NULL,

  -- scrypt, as "scrypt$N$r$p$salt$hash". Never a plaintext or reversible value,
  -- so even with the table in hand an attacker has to break each password
  -- individually against a deliberately slow function.
  password_hash   TEXT        NOT NULL,

  -- Brute-force braking. Counted in the database rather than in memory so it
  -- survives a serverless instance disappearing between attempts.
  failed_attempts INT         NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ,

  last_login_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Case-insensitive, so one person cannot end up with two accounts, and a
-- capitalised variant cannot be used to slip past a lockout.
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_email_key ON admin_users (lower(email));

CREATE TABLE IF NOT EXISTS admin_sessions (
  -- SHA-256 of the session token, never the token itself. The browser holds the
  -- only copy of the real value, so a leak of this table cannot be replayed as a
  -- logged-in session.
  token_hash    TEXT        PRIMARY KEY,
  admin_user_id BIGINT      NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,

  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at    TIMESTAMPTZ NOT NULL,
  -- Set on sign-out. Kept rather than deleted so a stolen cookie presented later
  -- is positively known to be dead.
  revoked_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS admin_sessions_user_idx ON admin_sessions (admin_user_id);
CREATE INDEX IF NOT EXISTS admin_sessions_expiry_idx ON admin_sessions (expires_at);

DROP TRIGGER IF EXISTS admin_users_touch ON admin_users;
CREATE TRIGGER admin_users_touch BEFORE UPDATE ON admin_users
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
