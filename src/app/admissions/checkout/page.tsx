import PageHero from "@/components/PageHero";
import Container from "@/components/ui/Container";
import { paymentsEnabled, PAYMENTS_DISABLED_NOTICE } from "@/config/payments";
import { formatNairaFromKobo, isPurchasable } from "@/config/prices";
import { integrationStatus } from "@/server/env";
import { postgresStore } from "@/server/store";
import CheckoutForm from "./CheckoutForm";

export const metadata = { title: "Checkout — AIBT" };
export const dynamic = "force-dynamic";

/**
 * Checkout.
 *
 * A server component: the basket is priced here from the catalogue, so the
 * browser is told the total but never gets to decide it. Course slugs arrive as
 * ?course=… and are looked up rather than trusted — an unknown or unpriced slug
 * simply does not appear.
 */
export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = params.course;
  const requested = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(
    (slug) => /^[a-z0-9-]{3,120}$/.test(slug)
  );

  const status = integrationStatus();
  const closed = !paymentsEnabled || !status.ready;

  // While closed, nothing is queried and no amount is shown. This is also the
  // path taken today, since payments stay off until Credo, the approved prices
  // and LearnWorlds access are all in place.
  if (closed) {
    return (
      <>
        <PageHero
          eyebrow="AIBT Admissions"
          title="Checkout"
          body="Online payment is being finalised."
        />
        <section className="py-16">
          <Container className="max-w-3xl">
            <div className="border border-hairline bg-white p-6 text-center">
              <p className="text-sm text-charcoal/80">{PAYMENTS_DISABLED_NOTICE}</p>
            </div>
          </Container>
        </section>
      </>
    );
  }

  const courses = [];
  for (const slug of [...new Set(requested)]) {
    const course = await postgresStore.getCourse(slug);
    if (course && isPurchasable(course) && course.lms_course_id) {
      courses.push(course);
    }
  }

  const totalKobo = courses.reduce(
    (sum, c) => sum + (c.approved_price_kobo ?? 0),
    0
  );

  return (
    <>
      <PageHero
        eyebrow="AIBT Admissions"
        title="Checkout"
        body="Confirm your details to continue to secure payment."
      />
      <section className="py-16">
        <Container className="max-w-3xl">
          {courses.length === 0 ? (
            <div className="border border-hairline bg-white p-6 text-center">
              <p className="text-sm text-charcoal/80">
                No course is selected for payment. Choose a course from the
                programmes pages to continue.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="border border-hairline bg-white p-6">
                <h2 className="font-serif text-lg font-semibold text-navy">
                  Your selection
                </h2>
                <table className="mt-4 w-full text-sm">
                  <tbody>
                    {courses.map((course) => (
                      <tr key={course.slug} className="border-b border-hairline/60">
                        <td className="py-2 text-charcoal/90">{course.title}</td>
                        <td className="py-2 text-right font-semibold text-navy whitespace-nowrap">
                          {formatNairaFromKobo(course.approved_price_kobo ?? 0)}
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td className="pt-3 font-semibold text-navy">Total</td>
                      <td className="pt-3 text-right font-semibold text-navy whitespace-nowrap">
                        {formatNairaFromKobo(totalKobo)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <CheckoutForm courseSlugs={courses.map((c) => c.slug)} />

              <p className="text-xs text-charcoal/60">
                Payment is completed on Credo&apos;s secure checkout. AIBT never
                sees or stores your card number, expiry date or CVV.
              </p>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
