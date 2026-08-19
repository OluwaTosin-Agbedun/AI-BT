import { postgresStore, type CourseRow } from "@/server/store";
import CourseRowForm from "./CourseRowForm";

export const metadata = {
  title: "Courses & LearnWorlds links — AIBT administration",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * Course catalogue: price and LearnWorlds link.
 *
 * Deliberately narrow. Course content — titles, duration, audience, outcomes,
 * modules — lives in src/data/programmes.ts and is changed in code, so this page
 * cannot alter what the public pages say about a programme. It manages only what
 * has to change at runtime: what a course costs, and which LearnWorlds course a
 * buyer is enrolled onto.
 *
 * Both are required for a sale. A course missing either stays on "Price Coming
 * Soon", and checkout refuses it — which is what prevents anyone paying for a
 * course they cannot be given access to.
 */
export default async function AdminCoursesPage() {
  let courses: CourseRow[] = [];
  let dbError: string | null = null;

  try {
    courses = await postgresStore.listCourses();
  } catch (error) {
    dbError = error instanceof Error ? error.message : "Database unavailable";
  }

  const sellable = courses.filter(
    (c) => !c.quote_only && c.approved_price_kobo !== null && c.lms_course_id
  ).length;
  const quoteOnly = courses.filter((c) => c.quote_only).length;
  const awaiting = courses.length - sellable - quoteOnly;

  const byTrack = courses.reduce<Record<string, CourseRow[]>>((groups, course) => {
    (groups[course.track] ??= []).push(course);
    return groups;
  }, {});

  const TRACK_LABELS: Record<string, string> = {
    certificate: "Certificate courses",
    mita: "MITA Academy",
    executive: "Executive education",
    emerging: "Emerging professionals",
    corporate: "Corporate & government (quoted)",
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="font-serif text-2xl font-semibold text-navy">
        Courses &amp; LearnWorlds links
      </h1>
      <p className="mt-1 text-sm text-charcoal/70">
        Set the approved price and the LearnWorlds course ID. Course content is
        managed in code and is not editable here.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="border border-hairline bg-white p-4">
          <p className="font-serif text-2xl font-semibold text-emerald-800">{sellable}</p>
          <p className="text-[12px] text-charcoal/70">on sale</p>
        </div>
        <div className="border border-hairline bg-white p-4">
          <p className="font-serif text-2xl font-semibold text-wine">{awaiting}</p>
          <p className="text-[12px] text-charcoal/70">awaiting a price or LearnWorlds ID</p>
        </div>
        <div className="border border-hairline bg-white p-4">
          <p className="font-serif text-2xl font-semibold text-navy">{quoteOnly}</p>
          <p className="text-[12px] text-charcoal/70">quoted, not sold online</p>
        </div>
      </div>

      <div className="mt-4 border border-hairline bg-offwhite/60 p-4 text-[13px] leading-relaxed text-charcoal/80">
        A course goes on sale only when it has <strong>both</strong> an approved price
        and a LearnWorlds ID. Clearing either takes it off sale immediately and it
        shows &ldquo;Price Coming Soon&rdquo; again. Prices are entered in whole naira
        and stored in kobo.
      </div>

      {dbError && (
        <div className="mt-6 border border-wine/30 bg-wine/5 p-4 text-sm text-wine">
          Database unavailable: {dbError}. Run <code>node scripts/migrate.mjs</code>.
        </div>
      )}

      {Object.entries(byTrack).map(([track, list]) => (
        <section key={track} className="mt-8">
          <h2 className="font-serif text-lg font-semibold text-navy">
            {TRACK_LABELS[track] ?? track}{" "}
            <span className="text-sm font-normal text-charcoal/60">({list.length})</span>
          </h2>
          <div className="mt-3 border border-hairline bg-white">
            {list.map((course) => (
              <CourseRowForm key={course.slug} course={course} />
            ))}
          </div>
        </section>
      ))}

      {courses.length === 0 && !dbError && (
        <p className="mt-8 border border-hairline bg-white p-6 text-center text-sm text-charcoal/60">
          No courses in the catalogue yet. Run <code>node scripts/migrate.mjs</code> to
          seed all 34.
        </p>
      )}
    </main>
  );
}
