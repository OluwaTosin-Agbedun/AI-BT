"use server";

import { revalidatePath } from "next/cache";
import { credoGateway } from "@/server/credo";
import { learnWorldsService } from "@/server/learnworlds";
import { resendMailer } from "@/server/emails";
import { finishFulfilment } from "@/server/fulfilment";
import { postgresStore } from "@/server/store";
import { env } from "@/server/env";

/**
 * Retry a paid-but-not-enrolled order.
 *
 * Only the enrolment half is retried — the payment is already verified and
 * settled, so this never re-charges anybody and never re-verifies. It exists for
 * the case AIBT was most concerned about: money taken, access not granted.
 *
 * Reachable only under /admin, which middleware.ts gates before the request
 * arrives.
 */
export async function retryEnrolment(formData: FormData): Promise<void> {
  const raw = formData.get("paymentReference");
  const reference = typeof raw === "string" ? raw.trim() : "";

  if (!/^AIBT-[A-F0-9]{24}$/.test(reference)) {
    return;
  }

  const orders = await postgresStore.ordersByReference(reference);

  // Retry only what is genuinely stuck: paid, and not already enrolled. An
  // enrolled order is skipped, so a double click cannot grant a second seat.
  const stuck = orders.filter(
    (order) => order.payment_status === "paid" && order.enrolment_status !== "enrolled"
  );

  if (stuck.length === 0) {
    revalidatePath("/admin/payments");
    return;
  }

  const totalKobo = orders.reduce((sum, order) => sum + order.amount_kobo, 0);

  await finishFulfilment(
    {
      store: postgresStore,
      gateway: credoGateway,
      lms: learnWorldsService,
      mailer: resendMailer,
      portalUrl: env.learnworlds.school
        ? `https://${env.learnworlds.school.replace(/^https?:\/\//, "")}`
        : "https://aibt.edu.ng",
    },
    reference,
    stuck,
    totalKobo
  );

  revalidatePath("/admin/payments");
}
