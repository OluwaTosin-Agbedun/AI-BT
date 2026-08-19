"use client";

import { useActionState } from "react";
import { saveCourse, type CourseFormState } from "./actions";
import type { CourseRow } from "@/server/store";

/**
 * One row of the course catalogue: price and LearnWorlds id.
 *
 * A course becomes purchasable only when both are set. Either field left blank
 * keeps it on "Price Coming Soon", which is the intended way to hold a course back
 * — there is no separate switch to forget.
 */
export default function CourseRowForm({ course }: { course: CourseRow }) {
  const [state, formAction, pending] = useActionState<CourseFormState, FormData>(
    saveCourse,
    { error: null, savedSlug: null }
  );

  const priceNaira =
    course.approved_price_kobo === null ? "" : String(course.approved_price_kobo / 100);

  const sellable = !course.quote_only && course.approved_price_kobo !== null && course.lms_course_id;
  const saved = state.savedSlug === course.slug && !state.error;

  const input =
    "w-full border border-hairline px-2 py-1.5 text-sm text-charcoal focus:border-navy focus:outline-none disabled:bg-offwhite disabled:text-charcoal/50";

  return (
    <form action={formAction} className="border-b border-hairline/60 last:border-0">
      <input type="hidden" name="slug" value={course.slug} />

      <div className="grid grid-cols-1 gap-3 p-4 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-4">
          <p className="text-sm font-semibold text-navy">{course.title}</p>
          <p className="mt-0.5 font-mono text-[11px] text-charcoal/60">{course.slug}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-navy/5 px-2 py-0.5 text-[10px] font-semibold text-navy/80">
              {course.track}
            </span>
            {course.quote_only ? (
              <span className="rounded bg-gold/10 px-2 py-0.5 text-[10px] font-semibold text-navy">
                quote only
              </span>
            ) : sellable ? (
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                on sale
              </span>
            ) : (
              <span className="rounded bg-wine/10 px-2 py-0.5 text-[10px] font-semibold text-wine">
                price coming soon
              </span>
            )}
          </div>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor={`price-${course.slug}`}
            className="text-[10px] font-semibold uppercase text-navy"
          >
            Price (₦)
          </label>
          <input
            id={`price-${course.slug}`}
            name="priceNaira"
            type="text"
            inputMode="numeric"
            defaultValue={priceNaira}
            disabled={course.quote_only}
            placeholder={course.quote_only ? "not sold online" : "e.g. 45000"}
            className={input}
          />
        </div>

        <div className="lg:col-span-4">
          <label
            htmlFor={`lms-${course.slug}`}
            className="text-[10px] font-semibold uppercase text-navy"
          >
            LearnWorlds course ID
          </label>
          <input
            id={`lms-${course.slug}`}
            name="lmsCourseId"
            type="text"
            defaultValue={course.lms_course_id ?? ""}
            maxLength={200}
            placeholder="paste from LearnWorlds"
            className={input}
          />
        </div>

        <div className="lg:col-span-1 lg:pt-4">
          <button
            type="submit"
            disabled={pending}
            className="w-full rounded bg-navy px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {pending ? "…" : saved ? "Saved" : "Save"}
          </button>
        </div>
      </div>

      {state.error && (
        <p role="alert" className="px-4 pb-3 text-[11px] text-wine">
          {state.error}
        </p>
      )}
    </form>
  );
}
