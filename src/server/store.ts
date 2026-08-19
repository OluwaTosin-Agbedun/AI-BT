import "server-only";
import { query, queryOne, isUniqueViolation } from "@/server/db";

/**
 * Data access for payments, records and enrolment automation.
 *
 * Everything the payment flow needs from storage is declared as the `Store`
 * interface, with a Postgres implementation here and an in-memory one in
 * store-memory.ts. That split is what lets the whole flow — including the
 * duplicate-webhook and failed-enrolment scenarios — be tested before any
 * database has been provisioned, and it keeps SQL out of the route handlers.
 */

export interface CourseRow {
  slug: string;
  title: string;
  track: string;
  lms_course_id: string | null;
  approved_price_kobo: number | null;
  quote_only: boolean;
}

export interface CustomerRow {
  id: number;
  email: string;
  full_name: string;
  phone: string | null;
  lms_user_id: string | null;
}

export type PaymentStatus =
  | "initiated"
  | "paid"
  | "failed"
  | "abandoned"
  | "refunded";
export type EnrolmentStatus = "pending" | "enrolled" | "failed";

export interface OrderRow {
  id: number;
  customer_id: number;
  course_slug: string;
  payment_reference: string;
  provider_ref: string | null;
  amount_kobo: number;
  currency: string;
  payment_status: PaymentStatus;
  verified_at: Date | null;
  failure_reason: string | null;
  enrolment_status: EnrolmentStatus;
  lms_course_id: string | null;
  lms_user_id: string | null;
  enrolment_attempts: number;
  enrolment_error: string | null;
  enrolled_at: Date | null;
  receipt_number: string | null;
  receipt_issued_at: Date | null;
  receipt_email_sent_at: Date | null;
  receipt_email_error: string | null;
  created_at: Date;
}

export interface NewOrderItem {
  courseSlug: string;
  amountKobo: number;
  lmsCourseId: string | null;
}

export interface WebhookInsert {
  provider: string;
  eventId: string;
  eventType: string | null;
  providerRef: string | null;
  signatureValid: boolean;
  payload: unknown;
}

export interface Store {
  getCourse(slug: string): Promise<CourseRow | null>;
  listCourses(): Promise<CourseRow[]>;

  /**
   * Update the two CMS-managed fields on a course.
   *
   * Course content stays in src/data/programmes.ts; only the price and the
   * LearnWorlds link are editable at runtime. Passing null clears a field, which
   * is how a course is taken off sale — no approved price means it reverts to
   * "Price Coming Soon".
   */
  updateCourse(
    slug: string,
    patch: { approvedPriceKobo: number | null; lmsCourseId: string | null }
  ): Promise<void>;

  upsertCustomer(input: {
    email: string;
    fullName: string;
    phone: string | null;
  }): Promise<CustomerRow>;
  getCustomerById(id: number): Promise<CustomerRow | null>;
  setCustomerLmsUserId(customerId: number, lmsUserId: string): Promise<void>;

  createOrders(input: {
    customerId: number;
    paymentReference: string;
    items: readonly NewOrderItem[];
  }): Promise<OrderRow[]>;

  ordersByReference(paymentReference: string): Promise<OrderRow[]>;
  ordersByProviderRef(providerRef: string): Promise<OrderRow[]>;

  attachProviderRef(paymentReference: string, providerRef: string): Promise<void>;

  /**
   * Settle every order under a provider reference.
   *
   * Returns only the orders this call actually moved from initiated to paid. A
   * replayed webhook therefore gets an empty array, which is how fulfilment knows
   * not to send a second receipt.
   */
  markPaid(providerRef: string, verifiedAt: Date): Promise<OrderRow[]>;

  markFailed(paymentReference: string, reason: string): Promise<void>;

  updateEnrolment(
    orderId: number,
    patch: {
      status: EnrolmentStatus;
      lmsUserId?: string | null;
      lmsCourseId?: string | null;
      error?: string | null;
    }
  ): Promise<void>;

  setReceipt(orderId: number, receiptNumber: string): Promise<void>;
  markReceiptEmail(
    orderId: number,
    result: { sentAt?: Date; error?: string }
  ): Promise<void>;

  /** Insert a webhook delivery. `duplicate` is true when already seen. */
  recordWebhookEvent(event: WebhookInsert): Promise<{ id: number; duplicate: boolean }>;
  markWebhookProcessed(id: number, error?: string): Promise<void>;

  /** Orders needing administrative follow-up: paid but not enrolled, or failed. */
  followUpOrders(limit?: number): Promise<OrderRow[]>;
  /** Recent deliveries that failed signature verification — possible tampering. */
  invalidSignatureEvents(limit?: number): Promise<
    Array<{ id: number; event_id: string; provider_ref: string | null; received_at: Date }>
  >;
}

const ORDER_COLUMNS = `
  id, customer_id, course_slug, payment_reference, provider_ref, amount_kobo,
  currency, payment_status, verified_at, failure_reason, enrolment_status,
  lms_course_id, lms_user_id, enrolment_attempts, enrolment_error, enrolled_at,
  receipt_number, receipt_issued_at, receipt_email_sent_at, receipt_email_error,
  created_at
`;

export const postgresStore: Store = {
  async getCourse(slug) {
    return queryOne<CourseRow>(
      `SELECT slug, title, track, lms_course_id, approved_price_kobo, quote_only
         FROM courses WHERE slug = $1`,
      [slug]
    );
  },

  async listCourses() {
    return query<CourseRow>(
      `SELECT slug, title, track, lms_course_id, approved_price_kobo, quote_only
         FROM courses ORDER BY track, title`
    );
  },

  async updateCourse(slug, patch) {
    // quote_only courses are never sold online, and a CHECK constraint forbids a
    // price on them, so the price is forced to NULL for those rather than letting
    // the write fail with a constraint error.
    await query(
      `UPDATE courses
          SET approved_price_kobo = CASE WHEN quote_only THEN NULL ELSE $2 END,
              lms_course_id = $3
        WHERE slug = $1`,
      [slug, patch.approvedPriceKobo, patch.lmsCourseId]
    );
  },

  async upsertCustomer({ email, fullName, phone }) {
    // Matched on lower(email) by the unique index, so a returning learner is the
    // same customer row regardless of how they typed their address, and keeps
    // their existing lms_user_id.
    const row = await queryOne<CustomerRow>(
      `INSERT INTO customers (email, full_name, phone)
            VALUES ($1, $2, $3)
       ON CONFLICT (lower(email)) DO UPDATE
            SET full_name = EXCLUDED.full_name,
                phone = COALESCE(EXCLUDED.phone, customers.phone)
       RETURNING id, email, full_name, phone, lms_user_id`,
      [email.trim().toLowerCase(), fullName.trim(), phone?.trim() || null]
    );
    if (!row) throw new Error("Failed to upsert customer");
    return row;
  },

  async getCustomerById(id) {
    return queryOne<CustomerRow>(
      `SELECT id, email, full_name, phone, lms_user_id FROM customers WHERE id = $1`,
      [id]
    );
  },

  async setCustomerLmsUserId(customerId, lmsUserId) {
    await query(`UPDATE customers SET lms_user_id = $2 WHERE id = $1`, [
      customerId,
      lmsUserId,
    ]);
  },

  async createOrders({ customerId, paymentReference, items }) {
    const created: OrderRow[] = [];
    for (const item of items) {
      const row = await queryOne<OrderRow>(
        `INSERT INTO orders
           (customer_id, course_slug, payment_reference, amount_kobo, lms_course_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${ORDER_COLUMNS}`,
        [customerId, item.courseSlug, paymentReference, item.amountKobo, item.lmsCourseId]
      );
      if (row) created.push(row);
    }
    return created;
  },

  async ordersByReference(paymentReference) {
    return query<OrderRow>(
      `SELECT ${ORDER_COLUMNS} FROM orders WHERE payment_reference = $1 ORDER BY id`,
      [paymentReference]
    );
  },

  async ordersByProviderRef(providerRef) {
    return query<OrderRow>(
      `SELECT ${ORDER_COLUMNS} FROM orders WHERE provider_ref = $1 ORDER BY id`,
      [providerRef]
    );
  },

  async attachProviderRef(paymentReference, providerRef) {
    // Only while still initiated: a provider reference is never re-pointed at a
    // settled order.
    await query(
      `UPDATE orders SET provider_ref = $2
         WHERE payment_reference = $1 AND payment_status = 'initiated'`,
      [paymentReference, providerRef]
    );
  },

  async markPaid(providerRef, verifiedAt) {
    // The WHERE clause is the idempotency: the second delivery of the same event
    // matches no rows because none are 'initiated' any more, so it returns [].
    // This is a single atomic statement, so two concurrent deliveries cannot both
    // win — Postgres serialises the update and one of them sees no rows.
    return query<OrderRow>(
      `UPDATE orders
          SET payment_status = 'paid', verified_at = $2
        WHERE provider_ref = $1 AND payment_status = 'initiated'
        RETURNING ${ORDER_COLUMNS}`,
      [providerRef, verifiedAt]
    );
  },

  async markFailed(paymentReference, reason) {
    await query(
      `UPDATE orders
          SET payment_status = 'failed', failure_reason = $2
        WHERE payment_reference = $1 AND payment_status = 'initiated'`,
      [paymentReference, reason.slice(0, 500)]
    );
  },

  async updateEnrolment(orderId, patch) {
    await query(
      `UPDATE orders
          SET enrolment_status = $2,
              lms_user_id = COALESCE($3, lms_user_id),
              lms_course_id = COALESCE($4, lms_course_id),
              enrolment_error = $5,
              enrolment_attempts = enrolment_attempts + 1,
              enrolled_at = CASE WHEN $2 = 'enrolled' THEN now() ELSE enrolled_at END
        WHERE id = $1`,
      [
        orderId,
        patch.status,
        patch.lmsUserId ?? null,
        patch.lmsCourseId ?? null,
        patch.error?.slice(0, 1000) ?? null,
      ]
    );
  },

  async setReceipt(orderId, receiptNumber) {
    await query(
      `UPDATE orders
          SET receipt_number = $2, receipt_issued_at = now()
        WHERE id = $1 AND receipt_number IS NULL`,
      [orderId, receiptNumber]
    );
  },

  async markReceiptEmail(orderId, result) {
    await query(
      `UPDATE orders SET receipt_email_sent_at = $2, receipt_email_error = $3
        WHERE id = $1`,
      [orderId, result.sentAt ?? null, result.error?.slice(0, 500) ?? null]
    );
  },

  async recordWebhookEvent(event) {
    try {
      const row = await queryOne<{ id: number }>(
        `INSERT INTO webhook_events
           (provider, event_id, event_type, provider_ref, signature_valid, payload)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [
          event.provider,
          event.eventId,
          event.eventType,
          event.providerRef,
          event.signatureValid,
          JSON.stringify(event.payload ?? {}),
        ]
      );
      if (!row) throw new Error("Failed to record webhook event");
      return { id: row.id, duplicate: false };
    } catch (error) {
      // Unique (provider, event_id) violated: this delivery has been seen. Not an
      // error — it is the duplicate protection doing its job.
      if (isUniqueViolation(error)) {
        const existing = await queryOne<{ id: number }>(
          `SELECT id FROM webhook_events WHERE provider = $1 AND event_id = $2`,
          [event.provider, event.eventId]
        );
        return { id: existing?.id ?? -1, duplicate: true };
      }
      throw error;
    }
  },

  async markWebhookProcessed(id, error) {
    await query(
      `UPDATE webhook_events SET processed_at = now(), process_error = $2 WHERE id = $1`,
      [id, error?.slice(0, 1000) ?? null]
    );
  },

  async followUpOrders(limit = 100) {
    return query<OrderRow>(
      `SELECT ${ORDER_COLUMNS} FROM orders
        WHERE (payment_status = 'paid' AND enrolment_status <> 'enrolled')
           OR payment_status = 'failed'
        ORDER BY created_at DESC
        LIMIT $1`,
      [limit]
    );
  },

  async invalidSignatureEvents(limit = 50) {
    return query<{
      id: number;
      event_id: string;
      provider_ref: string | null;
      received_at: Date;
    }>(
      `SELECT id, event_id, provider_ref, received_at
         FROM webhook_events
        WHERE signature_valid = FALSE
        ORDER BY received_at DESC
        LIMIT $1`,
      [limit]
    );
  },
};
