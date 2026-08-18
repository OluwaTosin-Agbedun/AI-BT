import Link from "next/link";
import PageHero from "@/components/PageHero";
import Container from "@/components/ui/Container";
import { paymentsEnabled, PAYMENTS_DISABLED_NOTICE } from "@/config/payments";
import { credoGateway } from "@/server/credo";
import { learnWorldsService } from "@/server/learnworlds";
import { resendMailer, enrolmentFailureAlert } from "@/server/emails";
import { completePayment, type CompletionOutcome } from "@/server/fulfilment";
import { postgresStore } from "@/server/store";
import { env, integrationStatus } from "@/server/env";

export const metadata = { title: "Payment result — AIBT" };
export const dynamic = "force-dynamic";

/**
 * Where Credo returns the customer.
 *
 * The reference in the URL is treated as a claim, not proof. This page calls
 * completePayment, which asks Credo server-side what actually happened and checks
 * the amount against the server's own total. Editing the URL therefore cannot
 * produce a success, and it is safe for this page and the webhook to race — the
 * settle step is atomic, so exactly one of them fulfils.
 */
const MESSAGES: Record<
  CompletionOutcome,
  { heading: string; body: string; tone: "good" | "warn" | "bad" }
> = {
  paid_and_enrolled: {
    heading: "Payment confirmed",
    body: "Your payment is confirmed and your course access is active. A receipt and an activation email are on their way.",
    tone: "good",
  },
  already_processed: {
    heading: "Payment confirmed",
    body: "This payment has already been processed. Your receipt was issued at the time; no further action is needed.",
    tone: "good",
  },
  paid_with_enrolment_failures: {
    heading: "Payment confirmed — access being finalised",
    body: "Your payment succeeded and your receipt has been issued, but at least one course could not be activated automatically. Our team has been alerted and will complete it. You do not need to pay again.",
    tone: "warn",
  },
  pending: {
    heading: "Payment still processing",
    body: "Your bank has not finished confirming this payment. Refresh this page in a moment; if it stays pending, no charge has been completed.",
    tone: "warn",
  },
  not_paid: {
    heading: "Payment not completed",
    body: "This payment was not completed, so nothing has been charged. You can try again from the course page.",
    tone: "bad",
  },
  amount_mismatch: {
    heading: "Payment needs review",
    body: "The amount confirmed does not match the amount for this order, so we have not activated the course. Our team has been alerted; please contact admissions before paying again.",
    tone: "bad",
  },
  unknown_reference: {
    heading: "Payment not found",
    body: "We could not find a payment with this reference. If you believe you were charged, contact admissions with the reference from your bank.",
    tone: "bad",
  },
};

const TONES = {
  good: "border-emerald-200 bg-emerald-50",
  warn: "border-gold/40 bg-gold/5",
  bad: "border-wine/30 bg-wine/5",
} as const;

export default async function PaymentResultPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const refParam = params.ref;
  const reference = typeof refParam === "string" ? refParam.trim() : "";

  const status = integrationStatus();
  if (!paymentsEnabled || !status.ready) {
    return (
      <>
        <PageHero eyebrow="AIBT Admissions" title="Payment" body="Online payment is being finalised." />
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

  // Validate the shape before it reaches a query.
  const valid = /^AIBT-[A-F0-9]{24}$/.test(reference);

  let outcome: CompletionOutcome = "unknown_reference";
  let enrolledCount = 0;

  if (valid) {
    try {
      const result = await completePayment(
        {
          store: postgresStore,
          gateway: credoGateway,
          lms: learnWorldsService,
          mailer: resendMailer,
          portalUrl: env.learnworlds.school
            ? `https://${env.learnworlds.school.replace(/^https?:\/\//, "")}`
            : "https://aibt.edu.ng",
          onEnrolmentFailure: async (failure) => {
            if (!env.adminEmail) return;
            const alert = enrolmentFailureAlert(failure);
            await resendMailer.send({ to: env.adminEmail, ...alert }).catch(() => {});
          },
        },
        reference
      );
      outcome = result.outcome;
      enrolledCount = result.enrolled.length;
    } catch (error) {
      // Never surface internals to the visitor. The webhook is the backstop: if
      // this page failed, Credo's delivery still completes the fulfilment.
      console.error("[AIBT] payment result failed", error);
      outcome = "pending";
    }
  }

  const message = MESSAGES[outcome];

  return (
    <>
      <PageHero eyebrow="AIBT Admissions" title="Payment result" body="" />
      <section className="py-16">
        <Container className="max-w-3xl">
          <div className={`border p-6 ${TONES[message.tone]}`}>
            <h2 className="font-serif text-xl font-semibold text-navy">
              {message.heading}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-charcoal/90">
              {message.body}
            </p>
            {enrolledCount > 0 && (
              <p className="mt-2 text-sm text-charcoal/80">
                {enrolledCount === 1
                  ? "1 course activated."
                  : `${enrolledCount} courses activated.`}
              </p>
            )}
            {valid && (
              <p className="mt-4 text-xs text-charcoal/60">
                Reference: <span className="font-mono">{reference}</span>
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/lms"
              className="rounded bg-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy/90"
            >
              Go to the learning portal
            </Link>
            <Link
              href="/contact"
              className="rounded border border-navy px-4 py-2 text-xs font-semibold text-navy transition-colors hover:bg-navy/5"
            >
              Contact admissions
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}
