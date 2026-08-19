import "server-only";
import crypto from "node:crypto";
import type { CredoGateway } from "@/server/credo";
import type { LearnWorldsService } from "@/server/learnworlds";
import type { Mailer } from "@/server/emails";
import { activationEmail, receiptEmail } from "@/server/emails";
import type { OrderRow, Store } from "@/server/store";

/**
 * Completing a payment: verify, settle, enrol, receipt.
 *
 * Safe to call repeatedly for the same reference, and deliberately so — it is
 * driven both by the Credo webhook and by the customer landing on the result
 * page, and those two can race. Exactly one of them does the work.
 *
 * The order of operations is the safety property:
 *   1. ask Credo, server-side, what actually happened
 *   2. compare the amount charged against the server's own total
 *   3. move the orders to paid in ONE atomic statement, and only act if that
 *      statement is what moved them
 *   4. only then enrol, issue receipts and send mail
 *
 * Nothing a customer or an attacker can send — a redirect, a forged body, a
 * replayed delivery — reaches step 4 without step 1 agreeing.
 */

export type CompletionOutcome =
  | "paid_and_enrolled"
  | "paid_with_enrolment_failures"
  | "already_processed"
  | "not_paid"
  | "amount_mismatch"
  | "unknown_reference"
  | "pending";

export interface CompletionResult {
  outcome: CompletionOutcome;
  paymentReference: string;
  /** Per-course enrolment results, for the result page and the admin view. */
  enrolled: string[];
  failed: Array<{ courseSlug: string; error: string }>;
  totalKobo: number;
}

export interface FulfilmentDeps {
  store: Store;
  gateway: CredoGateway;
  lms: LearnWorldsService;
  mailer: Mailer;
  /** Learner portal URL for the activation email; null when not configured yet. */
  portalUrl: string | null;
  /** Optional sink for staff alerts; failures here never block fulfilment. */
  onEnrolmentFailure?: (input: {
    paymentReference: string;
    customerEmail: string;
    courseSlug: string;
    error: string;
  }) => Promise<void>;
}

function receiptNumberFor(paymentReference: string): string {
  // Derived from the reference so a retry produces the same number rather than a
  // second receipt for one payment. The suffix keeps it short and readable.
  const digest = crypto
    .createHash("sha256")
    .update(paymentReference)
    .digest("hex")
    .slice(0, 6)
    .toUpperCase();
  return `AIBT-R-${digest}`;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Unknown error";
}

export async function completePayment(
  deps: FulfilmentDeps,
  paymentReference: string
): Promise<CompletionResult> {
  const base: CompletionResult = {
    outcome: "unknown_reference",
    paymentReference,
    enrolled: [],
    failed: [],
    totalKobo: 0,
  };

  const orders = await deps.store.ordersByReference(paymentReference);
  if (orders.length === 0) {
    return base;
  }

  const expectedTotal = orders.reduce((sum, o) => sum + o.amount_kobo, 0);
  base.totalKobo = expectedTotal;

  // Already settled by whichever of webhook/result-page arrived first.
  if (orders.every((o) => o.payment_status !== "initiated")) {
    const enrolled = orders.filter((o) => o.enrolment_status === "enrolled");
    const failed = orders.filter((o) => o.enrolment_status !== "enrolled");
    return {
      ...base,
      outcome: orders.some((o) => o.payment_status === "paid")
        ? "already_processed"
        : "not_paid",
      enrolled: enrolled.map((o) => o.course_slug),
      failed: failed.map((o) => ({
        courseSlug: o.course_slug,
        error: o.enrolment_error ?? "Not enrolled",
      })),
    };
  }

  // 1. The authoritative question: what does Credo say?
  const verified = await deps.gateway.verify(paymentReference);

  if (verified.status === "pending") {
    return { ...base, outcome: "pending" };
  }

  if (verified.status !== "paid") {
    await deps.store.markFailed(
      paymentReference,
      verified.message ?? "Credo reported the payment as not successful"
    );
    return { ...base, outcome: "not_paid" };
  }

  // 2. The amount must match what the server computed. A payment for the wrong
  // amount is never fulfilled: this is what stops a tampered or partial charge
  // from unlocking a course, and it is checked even though checkout already sent
  // the correct figure, because only this comparison is authoritative.
  if (verified.amountKobo !== expectedTotal) {
    await deps.store.markFailed(
      paymentReference,
      `Amount mismatch: expected ${expectedTotal} kobo, Credo reported ${verified.amountKobo ?? "none"}`
    );
    return { ...base, outcome: "amount_mismatch" };
  }

  // Credo may only reveal its own reference at verification time. Fall back to
  // ours so the settle step always has a key to work with.
  const providerRef = verified.providerRef ?? paymentReference;
  await deps.store.attachProviderRef(paymentReference, providerRef);

  // 3. One atomic statement moves initiated -> paid and returns only the rows it
  // moved. A concurrent webhook and page load both run this; exactly one gets a
  // non-empty result, and the loser stops here rather than sending a duplicate
  // receipt or enrolling twice.
  const settled = await deps.store.markPaid(providerRef, new Date());
  if (settled.length === 0) {
    return { ...base, outcome: "already_processed" };
  }

  return finishFulfilment(deps, paymentReference, settled, expectedTotal);
}

/**
 * Post-settlement work: enrol, receipt, email.
 *
 * Split out so the administrator page can retry just this part for an order that
 * is paid but not enrolled, without re-verifying or re-settling the payment.
 */
export async function finishFulfilment(
  deps: FulfilmentDeps,
  paymentReference: string,
  orders: OrderRow[],
  totalKobo: number
): Promise<CompletionResult> {
  const result: CompletionResult = {
    outcome: "paid_and_enrolled",
    paymentReference,
    enrolled: [],
    failed: [],
    totalKobo,
  };

  const customerId = orders[0].customer_id;
  const customer = await deps.store.getCustomerById(customerId);
  const email = customer?.email ?? "";
  const fullName = customer?.full_name ?? "Learner";

  // Resolve the learner once for the whole payment. A returning learner keeps
  // their existing account, so a second purchase adds to it rather than creating
  // a duplicate with separate progress.
  let lmsUserId: string | null = customer?.lms_user_id ?? null;
  let createdNewLearner = false;

  if (!lmsUserId) {
    try {
      const resolved = await deps.lms.findOrCreateUser({ email, fullName });
      lmsUserId = resolved.userId;
      createdNewLearner = resolved.created;
      await deps.store.setCustomerLmsUserId(customerId, resolved.userId);
    } catch (error) {
      // The money is taken and cannot be given access yet. Record it against
      // every course so the administrator page shows it, and do not throw: the
      // receipt must still go out, because the customer has been charged.
      const message = `Learner account: ${errorText(error)}`;
      for (const order of orders) {
        await deps.store.updateEnrolment(order.id, { status: "failed", error: message });
        result.failed.push({ courseSlug: order.course_slug, error: message });
        await deps.onEnrolmentFailure?.({
          paymentReference,
          customerEmail: email,
          courseSlug: order.course_slug,
          error: message,
        });
      }
    }
  }

  // Enrol each course independently: one failure must not deny access to the
  // others in the same payment.
  if (lmsUserId) {
    for (const order of orders) {
      const lmsCourseId = order.lms_course_id?.trim() || null;
      if (!lmsCourseId) {
        const message = "No LearnWorlds course id for this course";
        await deps.store.updateEnrolment(order.id, { status: "failed", error: message });
        result.failed.push({ courseSlug: order.course_slug, error: message });
        await deps.onEnrolmentFailure?.({
          paymentReference,
          customerEmail: email,
          courseSlug: order.course_slug,
          error: message,
        });
        continue;
      }

      try {
        await deps.lms.enrol({ userId: lmsUserId, lmsCourseId });
        await deps.store.updateEnrolment(order.id, {
          status: "enrolled",
          lmsUserId,
          lmsCourseId,
          error: null,
        });
        result.enrolled.push(order.course_slug);
      } catch (error) {
        const message = errorText(error);
        await deps.store.updateEnrolment(order.id, {
          status: "failed",
          lmsUserId,
          error: message,
        });
        result.failed.push({ courseSlug: order.course_slug, error: message });
        await deps.onEnrolmentFailure?.({
          paymentReference,
          customerEmail: email,
          courseSlug: order.course_slug,
          error: message,
        });
      }
    }
  }

  // Receipt: one per payment, its number derived from the reference so a retry
  // cannot mint a second one.
  const receiptNumber = receiptNumberFor(paymentReference);
  for (const order of orders) {
    await deps.store.setReceipt(order.id, `${receiptNumber}-${order.id}`);
  }

  if (email) {
    const receipt = receiptEmail({
      fullName,
      receiptNumber,
      paymentReference,
      lines: orders.map((o) => ({ title: o.course_slug, amountKobo: o.amount_kobo })),
      totalKobo,
      issuedAt: new Date(),
    });

    try {
      await deps.mailer.send({ to: email, ...receipt });
      for (const order of orders) {
        await deps.store.markReceiptEmail(order.id, { sentAt: new Date() });
      }
    } catch (error) {
      // A mail failure is recorded but never fails the payment: the customer has
      // paid and been enrolled, and the receipt can be resent.
      for (const order of orders) {
        await deps.store.markReceiptEmail(order.id, { error: errorText(error) });
      }
    }

    if (result.enrolled.length > 0) {
      const activation = activationEmail({
        fullName,
        courseTitles: result.enrolled,
        portalUrl: deps.portalUrl,
        isNewLearner: createdNewLearner,
      });
      try {
        await deps.mailer.send({ to: email, ...activation });
      } catch {
        // Non-fatal for the same reason.
      }
    }
  }

  result.outcome =
    result.failed.length === 0 ? "paid_and_enrolled" : "paid_with_enrolment_failures";
  return result;
}
