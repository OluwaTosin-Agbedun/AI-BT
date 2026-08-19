// Deliberately NOT server-only: this is the test double, used by the suite in
// plain Node. It holds no credentials and never touches a network or a database.
import type {
  CourseRow,
  CustomerRow,
  OrderRow,
  Store,
  WebhookInsert,
} from "@/server/store";

/**
 * In-memory Store, for tests and for local work before a database exists.
 *
 * It reimplements the guarantees the SQL schema enforces, rather than being a
 * loose stub — otherwise a test could pass here and still be wrong in Postgres.
 * Specifically:
 *   - (payment_reference, course_slug) is unique
 *   - (provider_ref, course_slug) is unique once a provider ref is attached
 *   - markPaid only moves rows out of 'initiated', and returns just those, so a
 *     replay observes no work to do
 *   - an 'enrolled' order is never moved back
 *   - (provider, event_id) is unique for webhook deliveries
 */
export function createMemoryStore(seedCourses: CourseRow[] = []): Store & {
  _orders(): OrderRow[];
  _customers(): CustomerRow[];
} {
  const courses = new Map<string, CourseRow>(seedCourses.map((c) => [c.slug, c]));
  const customers: CustomerRow[] = [];
  const orders: OrderRow[] = [];
  const webhooks: Array<{
    id: number;
    provider: string;
    event_id: string;
    provider_ref: string | null;
    signature_valid: boolean;
    received_at: Date;
    processed_at: Date | null;
    process_error: string | null;
  }> = [];

  let nextCustomerId = 1;
  let nextOrderId = 1;
  let nextWebhookId = 1;

  const findOrder = (id: number) => orders.find((o) => o.id === id);

  return {
    _orders: () => orders.map((o) => ({ ...o })),
    _customers: () => customers.map((c) => ({ ...c })),

    async getCourse(slug) {
      return courses.get(slug) ?? null;
    },

    async listCourses() {
      return [...courses.values()];
    },

    async updateCourse(slug, patch) {
      const course = courses.get(slug);
      if (!course) return;
      course.approved_price_kobo = course.quote_only ? null : patch.approvedPriceKobo;
      course.lms_course_id = patch.lmsCourseId;
    },

    async upsertCustomer({ email, fullName, phone }) {
      const key = email.trim().toLowerCase();
      const existing = customers.find((c) => c.email.toLowerCase() === key);
      if (existing) {
        existing.full_name = fullName.trim();
        existing.phone = phone?.trim() || existing.phone;
        return { ...existing };
      }
      const row: CustomerRow = {
        id: nextCustomerId++,
        email: key,
        full_name: fullName.trim(),
        phone: phone?.trim() || null,
        lms_user_id: null,
      };
      customers.push(row);
      return { ...row };
    },

    async getCustomerById(id) {
      const c = customers.find((x) => x.id === id);
      return c ? { ...c } : null;
    },

    async setCustomerLmsUserId(customerId, lmsUserId) {
      const c = customers.find((x) => x.id === customerId);
      if (c) c.lms_user_id = lmsUserId;
    },

    async createOrders({ customerId, paymentReference, items }) {
      const created: OrderRow[] = [];
      for (const item of items) {
        const clash = orders.some(
          (o) =>
            o.payment_reference === paymentReference &&
            o.course_slug === item.courseSlug
        );
        if (clash) {
          throw new Error(
            `duplicate order for ${item.courseSlug} under ${paymentReference}`
          );
        }
        const row: OrderRow = {
          id: nextOrderId++,
          customer_id: customerId,
          course_slug: item.courseSlug,
          payment_reference: paymentReference,
          provider_ref: null,
          amount_kobo: item.amountKobo,
          currency: "NGN",
          payment_status: "initiated",
          verified_at: null,
          failure_reason: null,
          enrolment_status: "pending",
          lms_course_id: item.lmsCourseId,
          lms_user_id: null,
          enrolment_attempts: 0,
          enrolment_error: null,
          enrolled_at: null,
          receipt_number: null,
          receipt_issued_at: null,
          receipt_email_sent_at: null,
          receipt_email_error: null,
          created_at: new Date(),
        };
        orders.push(row);
        created.push({ ...row });
      }
      return created;
    },

    async ordersByReference(paymentReference) {
      return orders
        .filter((o) => o.payment_reference === paymentReference)
        .map((o) => ({ ...o }));
    },

    async ordersByProviderRef(providerRef) {
      return orders
        .filter((o) => o.provider_ref === providerRef)
        .map((o) => ({ ...o }));
    },

    async attachProviderRef(paymentReference, providerRef) {
      for (const o of orders) {
        if (o.payment_reference === paymentReference && o.payment_status === "initiated") {
          const clash = orders.some(
            (other) =>
              other !== o &&
              other.provider_ref === providerRef &&
              other.course_slug === o.course_slug
          );
          if (clash) {
            throw new Error(
              `provider ref ${providerRef} already attached for ${o.course_slug}`
            );
          }
          o.provider_ref = providerRef;
        }
      }
    },

    async markPaid(providerRef, verifiedAt) {
      const moved: OrderRow[] = [];
      for (const o of orders) {
        if (o.provider_ref === providerRef && o.payment_status === "initiated") {
          o.payment_status = "paid";
          o.verified_at = verifiedAt;
          moved.push({ ...o });
        }
      }
      return moved;
    },

    async markFailed(paymentReference, reason) {
      for (const o of orders) {
        if (o.payment_reference === paymentReference && o.payment_status === "initiated") {
          o.payment_status = "failed";
          o.failure_reason = reason;
        }
      }
    },

    async updateEnrolment(orderId, patch) {
      const o = findOrder(orderId);
      if (!o) return;
      if (o.enrolment_status === "enrolled" && patch.status !== "enrolled") {
        throw new Error(`order ${orderId} already enrolled`);
      }
      o.enrolment_status = patch.status;
      o.lms_user_id = patch.lmsUserId ?? o.lms_user_id;
      o.lms_course_id = patch.lmsCourseId ?? o.lms_course_id;
      o.enrolment_error = patch.error ?? null;
      o.enrolment_attempts += 1;
      if (patch.status === "enrolled") o.enrolled_at = new Date();
    },

    async setReceipt(orderId, receiptNumber) {
      const o = findOrder(orderId);
      if (o && o.receipt_number === null) {
        o.receipt_number = receiptNumber;
        o.receipt_issued_at = new Date();
      }
    },

    async markReceiptEmail(orderId, result) {
      const o = findOrder(orderId);
      if (!o) return;
      o.receipt_email_sent_at = result.sentAt ?? null;
      o.receipt_email_error = result.error ?? null;
    },

    async recordWebhookEvent(event: WebhookInsert) {
      const existing = webhooks.find(
        (w) => w.provider === event.provider && w.event_id === event.eventId
      );
      if (existing) return { id: existing.id, duplicate: true };

      const row = {
        id: nextWebhookId++,
        provider: event.provider,
        event_id: event.eventId,
        provider_ref: event.providerRef,
        signature_valid: event.signatureValid,
        received_at: new Date(),
        processed_at: null as Date | null,
        process_error: null as string | null,
      };
      webhooks.push(row);
      return { id: row.id, duplicate: false };
    },

    async markWebhookProcessed(id, error) {
      const w = webhooks.find((x) => x.id === id);
      if (w) {
        w.processed_at = new Date();
        w.process_error = error ?? null;
      }
    },

    async followUpOrders(limit = 100) {
      return orders
        .filter(
          (o) =>
            (o.payment_status === "paid" && o.enrolment_status !== "enrolled") ||
            o.payment_status === "failed"
        )
        .slice(0, limit)
        .map((o) => ({ ...o }));
    },

    async invalidSignatureEvents(limit = 50) {
      return webhooks
        .filter((w) => !w.signature_valid)
        .slice(0, limit)
        .map((w) => ({
          id: w.id,
          event_id: w.event_id,
          provider_ref: w.provider_ref,
          received_at: w.received_at,
        }));
    },
  };
}
