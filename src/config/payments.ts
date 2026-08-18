/**
 * Central switch for the tuition payment flow.
 *
 * While this is `false` the site must not quote a price or take a payment:
 * course cards and detail pages show a disabled "Price Coming Soon" control
 * instead of a link into checkout, and /admissions/apply renders only a short
 * notice — no tuition amounts, payment plans, card fields or payment buttons.
 *
 * Turning this `true` is not sufficient on its own to start taking money. The
 * approved Credo integration has to be wired up first: redirect to Credo's
 * hosted checkout and verify the result server-side against Credo's API. Card
 * numbers, expiry dates and CVVs are never to be collected by this
 * application — Credo's checkout collects them, so the details never touch
 * AIBT's own pages or servers.
 *
 * "Fee available on request" wording on course and fees pages is separate from
 * this flag and stays as it is either way.
 */
export const paymentsEnabled = false;

/** Label shown in place of the payment CTA while payments are disabled. */
export const PRICE_COMING_SOON_LABEL = "Price Coming Soon";

/** Notice shown on /admissions/apply while payments are disabled. */
export const PAYMENTS_DISABLED_NOTICE =
  "Course prices and online payment will be available soon.";
