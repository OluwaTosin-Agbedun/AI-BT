import "server-only";
import { paymentsEnabled } from "@/config/payments";
import { toKoboAmount } from "@/config/prices";
import { postgresStore } from "@/server/store";
import type { PricingMap } from "@/types/pricing";

/**
 * Pricing for the public pages, read from the catalogue.
 *
 * This is the read side of the CMS: whatever an administrator sets at
 * /admin/courses appears here, and nothing is priced anywhere else. No price is
 * ever written in code, so none can be invented.
 *
 * A course is purchasable only when all four hold:
 *   - payments are switched on
 *   - it is not a quoted corporate programme
 *   - an approved price exists
 *   - a LearnWorlds course id exists
 *
 * The last condition is the one that matters most: it means a course can never be
 * bought before it can be delivered, so nobody pays for access that cannot be
 * granted.
 *
 * On any database error this returns an empty map, which renders every card as
 * "Price Coming Soon". Failing closed is the only safe direction here — the
 * alternative would be showing a stale or missing price beside a live pay button.
 */
export async function loadPricing(): Promise<PricingMap> {
  if (!paymentsEnabled) return {};

  try {
    const courses = await postgresStore.listCourses();
    const map: PricingMap = {};

    for (const course of courses) {
      const priceKobo = toKoboAmount(course.approved_price_kobo);
      map[course.slug] = {
        priceKobo,
        purchasable:
          !course.quote_only &&
          priceKobo !== null &&
          (course.lms_course_id?.trim() ?? "") !== "",
      };
    }
    return map;
  } catch {
    return {};
  }
}
