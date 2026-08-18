import { formatNairaFromKobo } from "@/config/prices";
import { paymentsEnabled } from "@/config/payments";
import { integrationStatus } from "@/server/env";
import { postgresStore, type OrderRow } from "@/server/store";
import { retryEnrolment } from "./actions";

export const metadata = {
  title: "Payments & enrolments — AIBT administration",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * Administrator view of failed payments and failed enrolments.
 *
 * The point of this page is the row that must never be missed: payment_status
 * 'paid' with enrolment_status not 'enrolled' — someone has been charged and has
 * no access. Those are listed first and can be retried in place.
 *
 * Access is gated by middleware.ts. Nothing here is cached, and the page is marked
 * noindex; the intent is that it is never reachable or retained by anything but an
 * authenticated staff browser.
 */
function StatusPill({ status }: { status: string }) {
  const tone =
    status === "enrolled" || status === "paid"
      ? "bg-emerald-50 text-emerald-800"
      : status === "pending"
        ? "bg-gold/10 text-navy"
        : "bg-wine/10 text-wine";
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${tone}`}>
      {status}
    </span>
  );
}

function OrderRowView({ order }: { order: OrderRow }) {
  const stuck = order.payment_status === "paid" && order.enrolment_status !== "enrolled";

  return (
    <tr className={`border-b border-hairline/60 ${stuck ? "bg-wine/5" : ""}`}>
      <td className="px-3 py-2 align-top">
        <div className="font-mono text-[11px] text-navy">{order.payment_reference}</div>
        <div className="text-[11px] text-charcoal/60">
          {new Date(order.created_at).toISOString().slice(0, 16).replace("T", " ")}
        </div>
      </td>
      <td className="px-3 py-2 align-top text-charcoal/90">{order.course_slug}</td>
      <td className="px-3 py-2 align-top whitespace-nowrap">
        {formatNairaFromKobo(order.amount_kobo)}
      </td>
      <td className="px-3 py-2 align-top">
        <StatusPill status={order.payment_status} />
      </td>
      <td className="px-3 py-2 align-top">
        <StatusPill status={order.enrolment_status} />
        {order.enrolment_attempts > 0 && (
          <div className="mt-1 text-[11px] text-charcoal/60">
            {order.enrolment_attempts} attempt{order.enrolment_attempts === 1 ? "" : "s"}
          </div>
        )}
      </td>
      <td className="px-3 py-2 align-top text-[11px] text-charcoal/70">
        {order.enrolment_error ?? order.failure_reason ?? "—"}
      </td>
      <td className="px-3 py-2 align-top">
        {stuck && (
          <form action={retryEnrolment}>
            <input type="hidden" name="paymentReference" value={order.payment_reference} />
            <button
              type="submit"
              className="rounded bg-navy px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-navy/90"
            >
              Retry enrolment
            </button>
          </form>
        )}
      </td>
    </tr>
  );
}

export default async function AdminPaymentsPage() {
  const status = integrationStatus();

  let orders: OrderRow[] = [];
  let invalidSignatures: Awaited<ReturnType<typeof postgresStore.invalidSignatureEvents>> = [];
  let dbError: string | null = null;

  try {
    orders = await postgresStore.followUpOrders(200);
    invalidSignatures = await postgresStore.invalidSignatureEvents(20);
  } catch (error) {
    // Before DATABASE_URL is set this page still has to render, so the operator
    // can see what is missing rather than a crash.
    dbError = error instanceof Error ? error.message : "Database unavailable";
  }

  const stuck = orders.filter(
    (o) => o.payment_status === "paid" && o.enrolment_status !== "enrolled"
  );
  const failedPayments = orders.filter((o) => o.payment_status === "failed");

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <h1 className="font-serif text-2xl font-semibold text-navy">
        Payments &amp; enrolments
      </h1>
      <p className="mt-1 text-sm text-charcoal/70">
        Administrative follow-up for payments that did not complete and enrolments
        that did not activate.
      </p>

      {/* Configuration state, so it is obvious why nothing is flowing yet. */}
      <div className="mt-6 border border-hairline bg-offwhite/60 p-4 text-sm">
        <p>
          <strong className="text-navy">Integration:</strong>{" "}
          {paymentsEnabled && status.ready ? (
            <span className="text-emerald-800">active</span>
          ) : (
            <span className="text-wine">inactive</span>
          )}
        </p>
        {!paymentsEnabled && (
          <p className="mt-1 text-[13px] text-charcoal/70">
            <code>paymentsEnabled</code> is false in src/config/payments.ts.
          </p>
        )}
        {status.missing.length > 0 && (
          <p className="mt-1 text-[13px] text-charcoal/70">
            Missing configuration: {status.missing.join(", ")}
          </p>
        )}
      </div>

      {dbError && (
        <div className="mt-6 border border-wine/30 bg-wine/5 p-4 text-sm text-wine">
          Database unavailable: {dbError}
        </div>
      )}

      <section className="mt-8">
        <h2 className="font-serif text-lg font-semibold text-navy">
          Paid but not enrolled{" "}
          <span className="text-sm font-normal text-charcoal/60">({stuck.length})</span>
        </h2>
        <p className="mt-1 text-[13px] text-charcoal/70">
          These customers have been charged and do not have access. Highest
          priority.
        </p>
        <div className="mt-3 overflow-x-auto border border-hairline bg-white">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-offwhite text-left text-[11px] uppercase text-charcoal/70">
              <tr>
                <th className="px-3 py-2 font-semibold">Reference</th>
                <th className="px-3 py-2 font-semibold">Course</th>
                <th className="px-3 py-2 font-semibold">Amount</th>
                <th className="px-3 py-2 font-semibold">Payment</th>
                <th className="px-3 py-2 font-semibold">Enrolment</th>
                <th className="px-3 py-2 font-semibold">Last error</th>
                <th className="px-3 py-2 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {stuck.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-charcoal/60">
                    Nothing outstanding.
                  </td>
                </tr>
              ) : (
                stuck.map((order) => <OrderRowView key={order.id} order={order} />)
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-serif text-lg font-semibold text-navy">
          Failed payments{" "}
          <span className="text-sm font-normal text-charcoal/60">
            ({failedPayments.length})
          </span>
        </h2>
        <p className="mt-1 text-[13px] text-charcoal/70">
          Nothing was charged for these. Listed so a customer reporting trouble can
          be traced.
        </p>
        <div className="mt-3 overflow-x-auto border border-hairline bg-white">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-offwhite text-left text-[11px] uppercase text-charcoal/70">
              <tr>
                <th className="px-3 py-2 font-semibold">Reference</th>
                <th className="px-3 py-2 font-semibold">Course</th>
                <th className="px-3 py-2 font-semibold">Amount</th>
                <th className="px-3 py-2 font-semibold">Payment</th>
                <th className="px-3 py-2 font-semibold">Enrolment</th>
                <th className="px-3 py-2 font-semibold">Reason</th>
                <th className="px-3 py-2 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {failedPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-charcoal/60">
                    None.
                  </td>
                </tr>
              ) : (
                failedPayments.map((order) => (
                  <OrderRowView key={order.id} order={order} />
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {invalidSignatures.length > 0 && (
        <section className="mt-10">
          <h2 className="font-serif text-lg font-semibold text-wine">
            Webhook deliveries with invalid signatures ({invalidSignatures.length})
          </h2>
          <p className="mt-1 text-[13px] text-charcoal/70">
            These were rejected and had no effect. Repeated entries suggest someone
            is attempting forged callbacks, or that CREDO_WEBHOOK_SECRET does not
            match what Credo is signing with.
          </p>
          <ul className="mt-3 space-y-1 border border-wine/30 bg-wine/5 p-4 text-[12px] font-mono text-charcoal/80">
            {invalidSignatures.map((event) => (
              <li key={event.id}>
                {new Date(event.received_at).toISOString()} · {event.event_id.slice(0, 24)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
