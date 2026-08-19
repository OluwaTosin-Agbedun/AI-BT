/**
 * Pricing as the public pages need it.
 *
 * Kept free of any server import so client components can use the type. The values
 * are produced server-side by src/server/catalogue.ts and passed down as props —
 * the browser is told the price, it never decides it.
 */
export interface CoursePricing {
  /** Approved price in kobo, or null when none is approved yet. */
  priceKobo: number | null;
  /**
   * Whether this course can actually be bought right now: payments switched on,
   * an approved price, a LearnWorlds course id, and not a quoted programme.
   * Anything else shows "Price Coming Soon".
   */
  purchasable: boolean;
}

/** Keyed by course slug. A slug absent from the map is not purchasable. */
export type PricingMap = Record<string, CoursePricing>;
