/**
 * Money helpers.
 *
 * Prices themselves are NOT here. They live in the `courses` table
 * (`approved_price_kobo`), which is the single runtime source of truth, so a
 * price can be corrected without a redeploy and cannot drift out of step with a
 * hard-coded copy. This file holds only the pure functions used on both sides of
 * that boundary.
 *
 * Amounts are integers in kobo throughout the system. Money is never held as a
 * float, so no rounding error can reach a charge or a receipt. ₦45,000 is
 * 4_500_000 kobo.
 */

/** Format kobo for display: 4_500_000 -> "₦45,000". */
export function formatNairaFromKobo(kobo: number): string {
  const naira = Math.round(kobo / 100);
  return `₦${naira.toLocaleString("en-NG")}`;
}

/**
 * Narrow an untrusted value to a usable kobo amount, or null.
 *
 * Applied to anything read back from an external system — a database column, a
 * Credo response — before it is treated as money. A negative, fractional,
 * absurdly large or non-numeric amount is rejected rather than charged.
 */
export function toKoboAmount(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isSafeInteger(n)) return null;
  if (n <= 0) return null;
  // A single course above ₦100,000,000 is not a real price; treat it as corrupt
  // data rather than attempting the charge.
  if (n > 10_000_000_000) return null;
  return n;
}

/**
 * Whether a course may be sold, given its catalogue row.
 *
 * A course is purchasable only with an approved price and not marked quote-only.
 * Everything else shows "Price Coming Soon". Callers pass the values straight
 * from the `courses` row so this single rule is applied everywhere.
 */
export function isPurchasable(course: {
  approved_price_kobo: number | null;
  quote_only: boolean;
}): boolean {
  if (course.quote_only) return false;
  return toKoboAmount(course.approved_price_kobo) !== null;
}
