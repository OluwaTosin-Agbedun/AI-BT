# AIBT payments, records and enrolment automation

How the payment → enrolment pipeline is built, how to switch it on, and how to run
the administrator side.

**Nothing is active.** `paymentsEnabled` is `false`, no course has an approved
price, and no LearnWorlds ids are set. Every course shows "Price Coming Soon" and
no charge is possible. Three independent things must be true before money can
move, so no single mistake can open it.

---

## What owns what

| | Owns |
|---|---|
| **LearnWorlds** | Course content, learner progress, communities, certificates |
| **This database** | Payments, records, enrolment automation |

The only LearnWorlds data stored here is the identifiers needed to enrol someone
and to prove afterwards that it happened.

## The four tables

| Table | Purpose |
|---|---|
| `courses` | Slug, approved price (kobo), LearnWorlds course id, quote-only flag |
| `customers` | Name, email, LearnWorlds user id |
| `orders` | One row per course purchased: amount, Credo reference, payment status, enrolment status, receipt, refund |
| `webhook_events` | Every Credo delivery, so the same payment is never processed twice |

`orders` holds one row per course, so one payment covering three courses is three
rows sharing a reference. Enrolment, receipt and refund state are therefore
tracked per course — which is what makes "paid, but one of three courses didn't
activate" a visible, fixable state rather than a silent loss.

---

## Setup

### 1. Create a database

Any Postgres works. Neon's free tier is enough:

1. Create a project at neon.tech
2. Copy the connection string (it ends `?sslmode=require`)

### 2. Apply the schema and seed the catalogue

```bash
psql "$DATABASE_URL" -f db/001_init.sql -f db/002_seed_courses.sql
```

Or `npm run db:migrate`. Both are safe to re-run: the schema is guarded with
`IF NOT EXISTS`, and re-seeding refreshes only titles and tracks — **it never
overwrites a price or LearnWorlds id you have set.**

### 3. Set environment variables

Copy `.env.example` to `.env.local` for local work, and set the same keys in
Vercel → Settings → Environment Variables. Never commit real values.

### 4. Fill in prices and LearnWorlds ids

Both are required per course. A course with a price but no LMS id **cannot be
bought** — checkout refuses it, deliberately, so nobody pays for something they
can't be given access to.

```sql
UPDATE courses
   SET approved_price_kobo = 4500000,          -- ₦45,000 — amounts are in KOBO
       lms_course_id = 'your-learnworlds-id'
 WHERE slug = 'policy-analysis-and-memo-writing';
```

Amounts are integer kobo, so ₦45,000 is `4500000`. Money is never a float.

To take a course off sale again, set `approved_price_kobo = NULL` — it reverts to
"Price Coming Soon" with no code change.

### 5. Point Credo's webhook at the site

```
https://your-domain/api/payments/credo/webhook
```

Set `CREDO_WEBHOOK_SECRET` to whatever Credo signs with. A wrong secret means
every delivery is rejected and logged — visible on the admin page under invalid
signatures.

### 6. Activate

Only when steps 1–5 are done: set `paymentsEnabled = true` in
`src/config/payments.ts`. If any environment variable is still missing, checkout
stays closed anyway and the admin page lists exactly what's absent.

---

## The administrator side

### Access

```
https://your-domain/admin/payments
```

Sign in with HTTP Basic when the browser prompts. Leave the username blank or put
anything; the password is `ADMIN_PASSWORD`.

Guarantees worth knowing:

- **It fails closed.** With `ADMIN_PASSWORD` unset or shorter than 12 characters
  the page returns 503, not an open page.
- Checked in middleware, so an unauthenticated request is refused **before** any
  database query runs.
- Never cached, `noindex`, and framing is denied.
- The password is compared in constant time, so it can't be guessed one character
  at a time by timing the responses.

Rotate access by changing `ADMIN_PASSWORD` in Vercel and redeploying. If more than
one or two people need access, replace Basic auth with real accounts rather than
sharing the password more widely.

### Using it

**Paid but not enrolled** — the section that matters. Each row is someone who has
been charged and has no access. "Retry enrolment" re-runs only the LearnWorlds
half: it never re-charges, never re-verifies, and skips any course already
enrolled, so clicking twice cannot grant a second seat or a second receipt.

Common causes, from the "Last error" column:

| Error | Meaning | Fix |
|---|---|---|
| `No LearnWorlds course id` | `courses.lms_course_id` is empty | Set the id, then retry |
| `Learner account: …` | Couldn't create/find the LearnWorlds user | Check LearnWorlds keys, then retry |
| `LearnWorlds responded 4xx/5xx` | LearnWorlds rejected or was down | Usually transient; retry |

**Failed payments** — nothing was charged. Listed so a customer reporting trouble
can be traced by reference.

**Invalid signatures** — deliveries that failed verification and had no effect.
A few may be noise; a steady stream means either `CREDO_WEBHOOK_SECRET` doesn't
match Credo, or someone is attempting forged callbacks. Both are worth acting on.

### Working in the database directly

The admin page is read-plus-retry only. For prices, ids, refunds and reporting,
use SQL — via Neon's or Supabase's built-in SQL editor, or `psql`:

```sql
-- Anyone charged who still lacks access. The query that matters most.
SELECT payment_reference, course_slug, amount_kobo, enrolment_error, created_at
  FROM orders
 WHERE payment_status = 'paid' AND enrolment_status <> 'enrolled'
 ORDER BY created_at DESC;
```

```sql
-- One customer's full history.
SELECT o.payment_reference, o.course_slug, o.payment_status, o.enrolment_status
  FROM orders o JOIN customers c ON c.id = o.customer_id
 WHERE lower(c.email) = lower('learner@example.com')
 ORDER BY o.created_at DESC;
```

```sql
-- Record a refund processed in Credo's dashboard.
UPDATE orders
   SET payment_status = 'refunded', refund_amount_kobo = 4500000,
       refund_reference = 'CREDO-REFUND-REF', refunded_at = now(),
       refund_reason = 'Customer request'
 WHERE payment_reference = 'AIBT-…' AND payment_status = 'paid';
```

The database enforces sane transitions regardless of what you type: a payment can
go `initiated → paid/failed/abandoned` and `paid → refunded`, and nothing else. An
`enrolled` row can't be un-enrolled. Those are triggers, so they hold even against
a mistaken UPDATE.

### Removing the admin route

If you'd rather manage everything through Neon/Supabase's own dashboard and not
have an admin page on the public domain at all, delete these two files:

```bash
rm -r src/app/admin
rm src/middleware.ts
```

Nothing else references them — the payment flow, webhook and emails are
unaffected, and the retry becomes the SQL above plus a redeploy. Deleting
`src/middleware.ts` is safe **only** because `/admin` is the sole thing it guards;
if you later add middleware for anything else, keep the file and remove just the
`/admin` matcher.

---

## Security properties

Established deliberately, and covered by tests:

- **The server decides the price.** The browser sends course slugs and contact
  details; amounts come from `courses`. A tampered form can't change the charge.
- **Success is verified server-side.** Credo is asked directly. A success redirect
  or a webhook body claiming success proves nothing on its own.
- **The amount is re-checked** against the server's total before anything is
  granted, so a partial or altered charge unlocks nothing.
- **Webhook signatures** are verified over the raw bytes with a timing-safe
  comparison. Failures are recorded, not silently dropped.
- **Duplicates are impossible**, at two layers: unique `(provider, event_id)`, and
  a single atomic statement that settles orders and reports only the rows it moved
  — so of a racing webhook and result page, exactly one fulfils.
- **No card data ever touches AIBT.** Card number, expiry and CVV are entered on
  Credo's hosted checkout.
- **No secrets in the client.** Every server module imports `server-only`, so a
  build fails if one is pulled into a browser bundle.
- **Parameterised SQL only**, so a hostile webhook body can't inject.
- **Email HTML is escaped**, so a customer's name can't inject markup into mail
  sent from AIBT's domain.

## Tests

```bash
npm test
```

21 tests covering the scenarios requested — new user, existing user (reuses the
LearnWorlds account rather than duplicating the learner), multiple courses
including one failing while the others succeed, and failed payment — plus replayed
webhooks, amount tampering, signature verification, and that the seed covers all
34 courses with no price smuggled in.

They run against the real payment code with an in-memory store that reimplements
the same constraints as the SQL schema, so **no database is needed to run them**.

## Still required before going live

1. **Approved prices** — the only thing that cannot be invented.
2. **Credo credentials and their API docs.** Everything provider-specific is in
   `src/server/credo.ts`, and each unverified detail is marked `CONFIRM:`. The
   paths and field names follow common Nigerian-gateway conventions but were not
   checked against Credo's own specification. A wrong field name fails loudly in
   sandbox; it cannot cause a silent mischarge, because nothing is granted unless
   verification succeeds and the amount matches.
3. **LearnWorlds credentials and the 34 course ids.** Same arrangement in
   `src/server/learnworlds.ts`.
