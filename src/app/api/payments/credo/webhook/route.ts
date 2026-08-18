import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { credoGateway, verifyWebhookSignature } from "@/server/credo";
import { learnWorldsService } from "@/server/learnworlds";
import { resendMailer, enrolmentFailureAlert } from "@/server/emails";
import { completePayment } from "@/server/fulfilment";
import { postgresStore } from "@/server/store";
import { env } from "@/server/env";

/**
 * Credo webhook receiver.
 *
 * Node runtime, not edge: it needs node:crypto for the HMAC comparison.
 * Never cached — every delivery must reach the handler.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Order of operations, and why:
 *
 *  1. Read the RAW body. Signature is computed over exact bytes, so parsing first
 *     and re-serialising would change them and break verification.
 *  2. Verify the signature before trusting any field in the body.
 *  3. Record the delivery — including one that failed verification, because
 *     repeated bad signatures are evidence of tampering and should be visible.
 *  4. Stop if this delivery id has been seen: that is the duplicate protection.
 *  5. Hand off to completePayment, which independently asks Credo what happened
 *     rather than believing the webhook's own claim of success.
 *
 * The body is treated as a notification that *something* changed, never as
 * evidence of what changed. A forged webhook therefore achieves nothing: step 5
 * consults Credo directly, and the amount is checked against the server's total.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();

  // Cap the body: an unbounded payload would let someone tie up a function.
  if (rawBody.length > 100_000) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  const signature =
    request.headers.get("x-credo-signature") ??
    request.headers.get("x-credo-webhook-signature") ??
    request.headers.get("x-signature");

  const signatureValid = verifyWebhookSignature(rawBody, signature);

  let payload: unknown = null;
  try {
    payload = rawBody === "" ? {} : JSON.parse(rawBody);
  } catch {
    payload = { unparseable: true };
  }

  const body = (typeof payload === "object" && payload !== null
    ? (payload as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const data = (typeof body.data === "object" && body.data !== null
    ? (body.data as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const asString = (value: unknown): string | null =>
    typeof value === "string" && value.trim() !== "" ? value.trim() : null;

  // Our own reference is what identifies the orders. Credo's reference is stored
  // for audit and for the settle key.
  const paymentReference =
    asString(data.reference) ??
    asString(body.reference) ??
    asString(data.merchantReference);

  const providerRef =
    asString(data.credoReference) ??
    asString(data.transRef) ??
    asString(body.credoReference);

  // A delivery id lets us recognise a replay. If Credo does not send one, derive a
  // stable id from the body so an identical redelivery is still detected as a
  // duplicate rather than reprocessed.
  const eventId =
    asString(body.eventId) ??
    asString(body.id) ??
    asString(request.headers.get("x-credo-event-id")) ??
    crypto.createHash("sha256").update(rawBody).digest("hex");

  let recorded: { id: number; duplicate: boolean };
  try {
    recorded = await postgresStore.recordWebhookEvent({
      provider: "credo",
      eventId,
      eventType: asString(body.event) ?? asString(body.type),
      providerRef,
      signatureValid,
      payload,
    });
  } catch {
    // Storage is unavailable. Answer 500 so Credo retries later rather than
    // considering this delivered — losing a payment notification is worse than a
    // retry.
    return NextResponse.json({ error: "Storage unavailable" }, { status: 500 });
  }

  // Reject after recording, so bad signatures are auditable. 401, not 400: this
  // is an authentication failure.
  if (!signatureValid) {
    await postgresStore.markWebhookProcessed(recorded.id, "Invalid signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // The duplicate gate. 200 so Credo stops retrying a delivery we already have.
  if (recorded.duplicate) {
    return NextResponse.json({ status: "duplicate_ignored" }, { status: 200 });
  }

  if (!paymentReference) {
    await postgresStore.markWebhookProcessed(recorded.id, "No payment reference in payload");
    return NextResponse.json({ error: "No payment reference" }, { status: 400 });
  }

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
      paymentReference
    );

    await postgresStore.markWebhookProcessed(recorded.id);

    // 200 even for not_paid or amount_mismatch: the notification was handled
    // correctly. Only an unexpected error should make Credo retry.
    return NextResponse.json({ status: result.outcome }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    await postgresStore.markWebhookProcessed(recorded.id, message);
    // 500 asks Credo to retry; the duplicate gate makes that retry safe.
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}

/** Anything other than POST is not a webhook. */
export async function GET() {
  return NextResponse.json({ error: "Method not allowed" }, { status: 405 });
}
