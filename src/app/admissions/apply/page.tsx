import Link from "next/link";
import PageHero from "@/components/PageHero";
import Container from "@/components/ui/Container";
import { paymentsEnabled, PAYMENTS_DISABLED_NOTICE } from "@/config/payments";

export const metadata = {
  title: paymentsEnabled ? "Enrol — AIBT" : "Enrolment & Tuition — AIBT",
};

/**
 * Enrolment landing page.
 *
 * Payment itself now happens at /admissions/checkout, which is reached from a
 * course so the server knows what is being bought and can price it. This page is
 * the general entry point and holds no payment interface of its own — the mock
 * checkout that used to live here was removed: it collected card details on an
 * AIBT page and displayed an unverified bank account, neither of which is
 * permissible.
 */
const hero = paymentsEnabled
  ? {
      eyebrow: "AIBT Admissions",
      title: "Enrol on a Course",
      body: "Choose your course, then complete enrolment and payment on Credo's secure checkout.",
    }
  : {
      eyebrow: "AIBT Admissions",
      title: "Enrolment & Tuition",
      body: "Programme fees remain available on request while online payment is being finalised. For enrolment enquiries in the meantime, contact AIBT admissions at info@aibt.ng.",
    };

export default function ApplyPage() {
  return (
    <>
      <PageHero eyebrow={hero.eyebrow} title={hero.title} body={hero.body} />
      <section className="py-16">
        <Container className="max-w-5xl">
          {paymentsEnabled ? (
            <div className="border border-hairline bg-white p-6">
              <h2 className="font-serif text-lg font-semibold text-navy">
                Select a course to continue
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-charcoal/80">
                Enrolment begins from the course you want, so that the correct
                programme and fee are carried through to payment.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/programmes/certificate-courses"
                  className="rounded bg-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy/90"
                >
                  Certificate Courses
                </Link>
                <Link
                  href="/programmes/mita-academy"
                  className="rounded border border-navy px-4 py-2 text-xs font-semibold text-navy transition-colors hover:bg-navy/5"
                >
                  MITA Academy
                </Link>
                <Link
                  href="/programmes/executive-education"
                  className="rounded border border-navy px-4 py-2 text-xs font-semibold text-navy transition-colors hover:bg-navy/5"
                >
                  Executive Education
                </Link>
              </div>
            </div>
          ) : (
            /* Payments are off, so no amount, payment plan, card field or payment
               button reaches the page — including on a direct visit with ?course=. */
            <div className="border border-hairline bg-white p-6 text-center">
              <p className="text-sm text-charcoal/80">{PAYMENTS_DISABLED_NOTICE}</p>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
