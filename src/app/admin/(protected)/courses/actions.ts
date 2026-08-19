"use server";

import { revalidatePath } from "next/cache";
import { currentAdmin } from "@/server/auth";
import { postgresStore } from "@/server/store";

export interface CourseFormState {
  error: string | null;
  savedSlug: string | null;
}

/**
 * Save the price and LearnWorlds id for one course.
 *
 * These are the only two runtime-editable fields: course content (title, duration,
 * audience, outcomes) stays in src/data/programmes.ts, so this cannot alter what
 * the public pages say about a programme — only what it costs and where it enrols.
 *
 * The session is re-checked here because a server action is its own endpoint and
 * can be called without the protected layout ever rendering.
 */
export async function saveCourse(
  _previous: CourseFormState,
  formData: FormData
): Promise<CourseFormState> {
  try {
    if ((await currentAdmin()) === null) {
      return { error: "Your session has expired. Sign in again.", savedSlug: null };
    }
  } catch {
    return { error: "The database is not reachable.", savedSlug: null };
  }

  const slug = String(formData.get("slug") ?? "").trim();
  if (!/^[a-z0-9-]{3,120}$/.test(slug)) {
    return { error: "Unknown course.", savedSlug: null };
  }

  const course = await postgresStore.getCourse(slug);
  if (!course) {
    return { error: "Unknown course.", savedSlug: null };
  }

  // LearnWorlds id: blank clears the link, which makes the course unsellable
  // because checkout refuses anything without one.
  const lmsRaw = String(formData.get("lmsCourseId") ?? "").trim();
  if (lmsRaw.length > 200) {
    return { error: "That LearnWorlds ID is too long.", savedSlug: null };
  }
  const lmsCourseId = lmsRaw === "" ? null : lmsRaw;

  // Price is entered in naira for legibility and stored in kobo, as an integer, so
  // no floating-point rounding can reach a charge.
  const priceRaw = String(formData.get("priceNaira") ?? "").trim();
  let approvedPriceKobo: number | null = null;

  if (priceRaw !== "" && !course.quote_only) {
    const naira = Number(priceRaw.replace(/[, ]/g, ""));
    if (!Number.isFinite(naira) || naira <= 0) {
      return { error: "Enter the price as a whole number of naira.", savedSlug: null };
    }
    if (!Number.isInteger(naira)) {
      return { error: "Enter whole naira, without kobo.", savedSlug: null };
    }
    if (naira > 100_000_000) {
      return { error: "That price looks wrong — check the figure.", savedSlug: null };
    }
    approvedPriceKobo = naira * 100;
  }

  try {
    await postgresStore.updateCourse(slug, { approvedPriceKobo, lmsCourseId });
  } catch (error) {
    console.error("[AIBT] saving course failed", error);
    return { error: "Could not save this course.", savedSlug: null };
  }

  revalidatePath("/admin/courses");
  // Course cards read purchasability from the catalogue, so the public pages have
  // to be revalidated or a newly priced course would still show "Price Coming Soon".
  revalidatePath("/programmes/certificate-courses");
  revalidatePath("/programmes/mita-academy");
  revalidatePath("/programmes/executive-education");
  revalidatePath("/");

  return { error: null, savedSlug: slug };
}
