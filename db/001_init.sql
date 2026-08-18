-- AIBT payment / LearnWorlds integration — initial schema.
--
-- Apply with:  psql "$DATABASE_URL" -f db/001_init.sql
-- Safe to re-run: every statement is guarded.
--
-- Scope. This database owns payments, records and enrolment automation only.
-- LearnWorlds stays the system of record for course content, learner progress,
-- communities and certificates. The only LearnWorlds data kept here is the
-- identifiers needed to enrol somebody and to prove afterwards that it happened.
--
-- Why it exists: without it a customer can pay Credo successfully and still fail
-- to receive course access, with no record to resolve the problem from. Every
-- table below exists to make that state visible and recoverable.
--
-- Four tables:
--   courses          slug, approved price, LearnWorlds course id
--   customers        name, email, LearnWorlds user id
--   orders           one row per course purchased: amount, Credo reference,
--                    payment status, enrolment status, receipt, refund
--   webhook_events   stops the same payment being processed twice
--
-- A note on `orders`: one row per course purchased, so a single Credo payment
-- covering three courses creates three rows sharing one reference. Enrolment,
-- receipt and refund state are therefore tracked per course, which is what
-- administrative follow-up needs — a payment can settle while one course of
-- three fails to enrol.
--
-- Several defences live in the schema rather than in application code, because a
-- constraint holds even when a handler is buggy, run concurrently, or replayed
-- by an attacker.

-- ---------------------------------------------------------------------------
-- courses
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS courses (
  slug                TEXT        PRIMARY KEY,
  title               TEXT        NOT NULL,
  track               TEXT        NOT NULL,

  -- LearnWorlds course id. NULL until AIBT supplies it. Enrolment refuses to
  -- proceed without it rather than take money for inaccessible content.
  lms_course_id       TEXT,

  -- Approved price in kobo, integer so no float rounding can touch money.
  -- NULL means no approved price: the course shows "Price Coming Soon" and
  -- cannot be bought. The absence of a price is the condition — there is no
  -- separate flag that could disagree with it.
  approved_price_kobo BIGINT      CHECK (approved_price_kobo IS NULL OR approved_price_kobo > 0),

  -- Corporate/government programmes are quoted and invoiced, never sold online.
  quote_only          BOOLEAN     NOT NULL DEFAULT FALSE,

  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A quote-only course must never carry a price, so it cannot be made
-- purchasable by someone filling in the wrong column.
ALTER TABLE courses DROP CONSTRAINT IF EXISTS courses_quote_only_unpriced;
ALTER TABLE courses ADD CONSTRAINT courses_quote_only_unpriced
  CHECK (NOT (quote_only AND approved_price_kobo IS NOT NULL));

-- ---------------------------------------------------------------------------
-- customers
--
-- Keyed on email, holding the LearnWorlds user id once known. This is what makes
-- the returning-learner case correct: a second purchase enrols the new course
-- under the existing LearnWorlds account instead of creating a duplicate learner.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id            BIGSERIAL   PRIMARY KEY,
  email         TEXT        NOT NULL,
  full_name     TEXT        NOT NULL,
  phone         TEXT,
  lms_user_id   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Case-insensitive: prevents two accounts for one person differing only by
-- capitalisation, which would split their enrolments across two LMS users.
CREATE UNIQUE INDEX IF NOT EXISTS customers_email_key ON customers (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS customers_lms_user_key
  ON customers (lms_user_id) WHERE lms_user_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- orders — one row per course purchased
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id                  BIGSERIAL   PRIMARY KEY,
  customer_id         BIGINT      NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
  course_slug         TEXT        NOT NULL REFERENCES courses (slug) ON DELETE RESTRICT,

  -- Our reference, handed to Credo and shown to the customer. Shared by every
  -- row of one checkout. Random, never sequential: a guessable reference would
  -- let someone probe other people's orders.
  payment_reference   TEXT        NOT NULL,

  -- Credo's transaction reference, recorded once they report on it.
  provider_ref        TEXT,

  -- The price of THIS course as charged, computed server-side from
  -- courses.approved_price_kobo and never taken from the browser. Snapshotted so
  -- a later price change cannot rewrite what somebody actually paid.
  amount_kobo         BIGINT      NOT NULL CHECK (amount_kobo > 0),
  currency            TEXT        NOT NULL DEFAULT 'NGN' CHECK (currency IN ('NGN')),

  -- initiated -> paid | failed | abandoned, and paid -> refunded.
  -- Transitions are enforced by trigger below.
  payment_status      TEXT        NOT NULL DEFAULT 'initiated'
                        CHECK (payment_status IN
                          ('initiated', 'paid', 'failed', 'abandoned', 'refunded')),
  -- Set only after Credo has been asked, server-side, to confirm the charge.
  -- A success redirect never sets this.
  verified_at         TIMESTAMPTZ,
  failure_reason      TEXT,

  -- Enrolment, tracked per course because a settled payment can still fail here.
  enrolment_status    TEXT        NOT NULL DEFAULT 'pending'
                        CHECK (enrolment_status IN ('pending', 'enrolled', 'failed')),
  lms_course_id       TEXT,
  lms_user_id         TEXT,
  enrolment_attempts  INT         NOT NULL DEFAULT 0,
  enrolment_error     TEXT,
  enrolled_at         TIMESTAMPTZ,

  -- Receipt, issued once payment is verified.
  receipt_number      TEXT,
  receipt_issued_at   TIMESTAMPTZ,
  receipt_email_sent_at TIMESTAMPTZ,
  receipt_email_error TEXT,

  -- Refunds.
  refund_amount_kobo  BIGINT      CHECK (refund_amount_kobo IS NULL OR refund_amount_kobo > 0),
  refund_reference    TEXT,
  refunded_at         TIMESTAMPTZ,
  refund_reason       TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A course appears at most once per checkout, so a double-submitted form cannot
-- charge for the same course twice in one payment.
CREATE UNIQUE INDEX IF NOT EXISTS orders_reference_course_key
  ON orders (payment_reference, course_slug);

-- The core duplicate-payment defence. Once Credo's reference is attached, the
-- pair (provider_ref, course_slug) is unique, so a replayed or forged webhook
-- cannot create a second paid row or a second enrolment for that course —
-- however many times it arrives, and even if two deliveries race.
CREATE UNIQUE INDEX IF NOT EXISTS orders_provider_ref_course_key
  ON orders (provider_ref, course_slug) WHERE provider_ref IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS orders_receipt_number_key
  ON orders (receipt_number) WHERE receipt_number IS NOT NULL;

-- Indexes for the administrator page: paid-but-not-enrolled, and failures.
CREATE INDEX IF NOT EXISTS orders_payment_status_idx
  ON orders (payment_status, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_enrolment_followup_idx
  ON orders (enrolment_status, created_at DESC)
  WHERE payment_status = 'paid' AND enrolment_status <> 'enrolled';
CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders (customer_id);
CREATE INDEX IF NOT EXISTS orders_reference_idx ON orders (payment_reference);

-- ---------------------------------------------------------------------------
-- webhook_events — recorded before being acted on
--
-- Two jobs: an audit trail of what Credo actually sent, including deliveries that
-- failed signature verification, and idempotency keyed on Credo's own delivery
-- id. Inserting the event first means a crash mid-processing cannot lose the
-- record, and a retry is recognised rather than re-run.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS webhook_events (
  id                BIGSERIAL   PRIMARY KEY,
  provider          TEXT        NOT NULL DEFAULT 'credo',
  event_id          TEXT        NOT NULL,
  event_type        TEXT,
  provider_ref      TEXT,

  -- Recorded, not assumed. Failed verifications are kept deliberately: repeated
  -- invalid signatures are evidence of tampering and should be visible.
  signature_valid   BOOLEAN     NOT NULL,
  payload           JSONB       NOT NULL,

  processed_at      TIMESTAMPTZ,
  process_error     TEXT,
  received_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS webhook_events_provider_event_key
  ON webhook_events (provider, event_id);
CREATE INDEX IF NOT EXISTS webhook_events_unprocessed_idx
  ON webhook_events (received_at DESC) WHERE processed_at IS NULL;
CREATE INDEX IF NOT EXISTS webhook_events_invalid_idx
  ON webhook_events (received_at DESC) WHERE signature_valid = FALSE;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Allowed payment transitions, enforced in the database so no application bug or
-- forged webhook can settle, unsettle or re-settle a payment out of order:
--   initiated -> paid | failed | abandoned
--   paid      -> refunded
--   failed / abandoned / refunded -> nothing
CREATE OR REPLACE FUNCTION guard_payment_status() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.payment_status = OLD.payment_status THEN
    RETURN NEW;
  END IF;

  IF OLD.payment_status = 'initiated'
     AND NEW.payment_status IN ('paid', 'failed', 'abandoned') THEN
    RETURN NEW;
  END IF;

  IF OLD.payment_status = 'paid' AND NEW.payment_status = 'refunded' THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'order % (%): refusing payment_status change % -> %',
    OLD.id, OLD.payment_reference, OLD.payment_status, NEW.payment_status;
END;
$$ LANGUAGE plpgsql;

-- An enrolment, once granted, is not silently withdrawn by a later retry.
CREATE OR REPLACE FUNCTION guard_enrolment_status() RETURNS TRIGGER AS $$
BEGIN
  IF OLD.enrolment_status = 'enrolled' AND NEW.enrolment_status <> 'enrolled' THEN
    RAISE EXCEPTION 'order % is already enrolled, refusing change to %',
      OLD.id, NEW.enrolment_status;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS courses_touch ON courses;
CREATE TRIGGER courses_touch BEFORE UPDATE ON courses
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS customers_touch ON customers;
CREATE TRIGGER customers_touch BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS orders_touch ON orders;
CREATE TRIGGER orders_touch BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS orders_guard_payment ON orders;
CREATE TRIGGER orders_guard_payment BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION guard_payment_status();

DROP TRIGGER IF EXISTS orders_guard_enrolment ON orders;
CREATE TRIGGER orders_guard_enrolment BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION guard_enrolment_status();
