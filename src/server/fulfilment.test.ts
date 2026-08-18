import { describe, expect, it, vi } from "vitest";
import { completePayment, type FulfilmentDeps } from "@/server/fulfilment";
import { createMemoryStore } from "@/server/store-memory";
import type { CourseRow, Store } from "@/server/store";
import type { CredoGateway, VerifyResult } from "@/server/credo";
import type { LearnWorldsService } from "@/server/learnworlds";
import type { Mailer } from "@/server/emails";

/**
 * The four scenarios AIBT asked to be covered — new user, existing user, multiple
 * courses, failed payment — plus the two that protect the money: a replayed
 * webhook and a mismatched amount.
 *
 * These exercise the real fulfilment code against the in-memory store, which
 * reimplements the same constraints the SQL schema enforces. Credo and
 * LearnWorlds are the only things faked, because they are the external systems.
 */

const course = (slug: string, priceKobo: number, lmsId: string | null): CourseRow => ({
  slug,
  title: `Certificate in ${slug}`,
  track: "certificate",
  lms_course_id: lmsId,
  approved_price_kobo: priceKobo,
  quote_only: false,
});

const PAID: VerifyResult = {
  status: "paid",
  amountKobo: 0, // overwritten per test
  providerRef: "CREDO-REF-1",
  message: "Approved",
};

function fakeGateway(verify: VerifyResult): CredoGateway {
  return {
    initiate: async () => ({ authorizationUrl: "https://credo.test/pay", providerRef: null }),
    verify: async () => verify,
  };
}

function fakeLms(overrides: Partial<LearnWorldsService> = {}) {
  const findOrCreateUser = vi.fn(async () => ({ userId: "LW-USER-1", created: true }));
  const enrol = vi.fn(async () => {});
  return { findOrCreateUser, enrol, ...overrides } as LearnWorldsService & {
    findOrCreateUser: typeof findOrCreateUser;
    enrol: typeof enrol;
  };
}

function fakeMailer() {
  const sent: Array<{ to: string; subject: string }> = [];
  const mailer: Mailer = {
    async send({ to, subject }) {
      sent.push({ to, subject });
    },
  };
  return { mailer, sent };
}

/** Set up a store with a basket already at 'initiated', as checkout would leave it. */
async function seedBasket(
  courses: CourseRow[],
  opts: { email?: string; lmsUserId?: string | null } = {}
) {
  const store = createMemoryStore(courses);
  const customer = await store.upsertCustomer({
    email: opts.email ?? "amina@example.com",
    fullName: "Amina Bello",
    phone: null,
  });
  if (opts.lmsUserId) {
    await store.setCustomerLmsUserId(customer.id, opts.lmsUserId);
  }
  const reference = "AIBT-ABCDEF0123456789ABCDEF01";
  await store.createOrders({
    customerId: customer.id,
    paymentReference: reference,
    items: courses.map((c) => ({
      courseSlug: c.slug,
      amountKobo: c.approved_price_kobo!,
      lmsCourseId: c.lms_course_id,
    })),
  });
  return { store, reference, customerId: customer.id };
}

function deps(
  store: Store,
  gateway: CredoGateway,
  lms: LearnWorldsService,
  mailer: Mailer
): FulfilmentDeps {
  return { store, gateway, lms, mailer, portalUrl: "https://school.test" };
}

describe("new user paying for one course", () => {
  it("creates the learner, enrols them, and sends receipt and activation", async () => {
    const c = course("policy-analysis", 4_500_000, "LW-COURSE-1");
    const { store, reference } = await seedBasket([c]);
    const lms = fakeLms();
    const { mailer, sent } = fakeMailer();

    const result = await completePayment(
      deps(store, fakeGateway({ ...PAID, amountKobo: 4_500_000 }), lms, mailer),
      reference
    );

    expect(result.outcome).toBe("paid_and_enrolled");
    expect(result.enrolled).toEqual(["policy-analysis"]);
    expect(result.failed).toEqual([]);

    expect(lms.findOrCreateUser).toHaveBeenCalledTimes(1);
    expect(lms.enrol).toHaveBeenCalledWith({
      userId: "LW-USER-1",
      lmsCourseId: "LW-COURSE-1",
    });

    const [order] = store._orders();
    expect(order.payment_status).toBe("paid");
    expect(order.enrolment_status).toBe("enrolled");
    expect(order.verified_at).not.toBeNull();
    expect(order.receipt_number).not.toBeNull();

    // Both emails, and nothing sent to anyone else.
    expect(sent).toHaveLength(2);
    expect(sent.every((m) => m.to === "amina@example.com")).toBe(true);
  });
});

describe("existing user buying an additional course", () => {
  it("reuses the stored LearnWorlds account instead of creating a second one", async () => {
    const c = course("governance-risk", 6_000_000, "LW-COURSE-9");
    const { store, reference } = await seedBasket([c], { lmsUserId: "LW-EXISTING-7" });
    const lms = fakeLms();
    const { mailer } = fakeMailer();

    const result = await completePayment(
      deps(store, fakeGateway({ ...PAID, amountKobo: 6_000_000 }), lms, mailer),
      reference
    );

    expect(result.outcome).toBe("paid_and_enrolled");
    // The critical assertion: no new learner account, so progress and
    // certificates stay on the one profile.
    expect(lms.findOrCreateUser).not.toHaveBeenCalled();
    expect(lms.enrol).toHaveBeenCalledWith({
      userId: "LW-EXISTING-7",
      lmsCourseId: "LW-COURSE-9",
    });
  });
});

describe("one payment covering multiple courses", () => {
  it("enrols every course", async () => {
    const courses = [
      course("a-course", 1_000_000, "LW-A"),
      course("b-course", 2_000_000, "LW-B"),
      course("c-course", 3_000_000, "LW-C"),
    ];
    const { store, reference } = await seedBasket(courses);
    const lms = fakeLms();
    const { mailer } = fakeMailer();

    const result = await completePayment(
      deps(store, fakeGateway({ ...PAID, amountKobo: 6_000_000 }), lms, mailer),
      reference
    );

    expect(result.outcome).toBe("paid_and_enrolled");
    expect(result.enrolled.sort()).toEqual(["a-course", "b-course", "c-course"]);
    expect(lms.enrol).toHaveBeenCalledTimes(3);
    // The learner is resolved once for the whole payment, not once per course.
    expect(lms.findOrCreateUser).toHaveBeenCalledTimes(1);
  });

  it("still enrols the others when one course fails, and flags the failure", async () => {
    const courses = [
      course("good-one", 1_000_000, "LW-GOOD"),
      course("bad-one", 2_000_000, "LW-BAD"),
    ];
    const { store, reference } = await seedBasket(courses);
    const lms = fakeLms({
      enrol: vi.fn(async ({ lmsCourseId }: { userId: string; lmsCourseId: string }) => {
        if (lmsCourseId === "LW-BAD") throw new Error("LearnWorlds responded 500");
      }),
    });
    const { mailer, sent } = fakeMailer();

    const result = await completePayment(
      deps(store, fakeGateway({ ...PAID, amountKobo: 3_000_000 }), lms, mailer),
      reference
    );

    expect(result.outcome).toBe("paid_with_enrolment_failures");
    expect(result.enrolled).toEqual(["good-one"]);
    expect(result.failed).toEqual([
      { courseSlug: "bad-one", error: "LearnWorlds responded 500" },
    ]);

    // The receipt still goes out: the customer was charged for both.
    expect(sent.some((m) => m.subject.includes("receipt"))).toBe(true);

    // And the stuck row is exactly what the admin page looks for.
    const followUp = await store.followUpOrders();
    expect(followUp.map((o) => o.course_slug)).toEqual(["bad-one"]);
  });
});

describe("failed payment", () => {
  it("marks the orders failed, enrols nothing and emails nobody", async () => {
    const c = course("policy-analysis", 4_500_000, "LW-COURSE-1");
    const { store, reference } = await seedBasket([c]);
    const lms = fakeLms();
    const { mailer, sent } = fakeMailer();

    const result = await completePayment(
      deps(
        store,
        fakeGateway({
          status: "failed",
          amountKobo: null,
          providerRef: null,
          message: "Insufficient funds",
        }),
        lms,
        mailer
      ),
      reference
    );

    expect(result.outcome).toBe("not_paid");
    expect(lms.enrol).not.toHaveBeenCalled();
    expect(sent).toHaveLength(0);

    const [order] = store._orders();
    expect(order.payment_status).toBe("failed");
    expect(order.failure_reason).toBe("Insufficient funds");
    expect(order.enrolment_status).toBe("pending");
  });
});

describe("duplicate processing", () => {
  it("does not enrol or email twice when fulfilment runs again", async () => {
    const c = course("policy-analysis", 4_500_000, "LW-COURSE-1");
    const { store, reference } = await seedBasket([c]);
    const lms = fakeLms();
    const { mailer, sent } = fakeMailer();
    const d = deps(store, fakeGateway({ ...PAID, amountKobo: 4_500_000 }), lms, mailer);

    const first = await completePayment(d, reference);
    // Simulates the webhook arriving after the result page already fulfilled, or
    // Credo redelivering the same event.
    const second = await completePayment(d, reference);

    expect(first.outcome).toBe("paid_and_enrolled");
    expect(second.outcome).toBe("already_processed");

    expect(lms.enrol).toHaveBeenCalledTimes(1);
    expect(sent).toHaveLength(2); // receipt + activation, once only
  });

  it("recognises a repeated webhook delivery id", async () => {
    const store = createMemoryStore([]);
    const event = {
      provider: "credo",
      eventId: "evt_123",
      eventType: "transaction.successful",
      providerRef: "CREDO-REF-1",
      signatureValid: true,
      payload: {},
    };

    const first = await store.recordWebhookEvent(event);
    const second = await store.recordWebhookEvent(event);

    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(second.id).toBe(first.id);
  });
});

describe("amount tampering", () => {
  it("refuses to fulfil when Credo reports a different amount", async () => {
    const c = course("policy-analysis", 4_500_000, "LW-COURSE-1");
    const { store, reference } = await seedBasket([c]);
    const lms = fakeLms();
    const { mailer, sent } = fakeMailer();

    // Paid, but for ₦100 instead of ₦45,000.
    const result = await completePayment(
      deps(store, fakeGateway({ ...PAID, amountKobo: 10_000 }), lms, mailer),
      reference
    );

    expect(result.outcome).toBe("amount_mismatch");
    expect(lms.enrol).not.toHaveBeenCalled();
    expect(sent).toHaveLength(0);

    const [order] = store._orders();
    expect(order.payment_status).toBe("failed");
    expect(order.enrolment_status).toBe("pending");
  });
});

describe("unknown reference", () => {
  it("reports unknown rather than touching anything", async () => {
    const store = createMemoryStore([]);
    const lms = fakeLms();
    const { mailer } = fakeMailer();

    const result = await completePayment(
      deps(store, fakeGateway({ ...PAID, amountKobo: 1 }), lms, mailer),
      "AIBT-000000000000000000000000"
    );

    expect(result.outcome).toBe("unknown_reference");
    expect(lms.findOrCreateUser).not.toHaveBeenCalled();
  });
});
