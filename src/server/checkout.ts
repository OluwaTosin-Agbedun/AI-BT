import "server-only";
import { paymentsEnabled } from "@/config/payments";
import { isPurchasable, toKoboAmount } from "@/config/prices";
import { integrationStatus, env } from "@/server/env";
import { newPaymentReference, type CredoGateway } from "@/server/credo";
import type { NewOrderItem, Store } from "@/server/store";

/**
 * Starting a payment.
 *
 * The server decides everything that matters here. The browser supplies only who
 * is buying and which course slugs; the price, the total and the reference are all
 * derived server-side, so a tampered form cannot change what is charged.
 */

export class CheckoutError extends Error {
  constructor(
    message: string,
    readonly code:
      | "disabled"
      | "not_configured"
      | "invalid_input"
      | "unavailable"
  ) {
    super(message);
  }
}

export interface CheckoutInput {
  fullName: string;
  email: string;
  phone?: string | null;
  courseSlugs: readonly string[];
}

export interface CheckoutStarted {
  authorizationUrl: string;
  paymentReference: string;
  totalKobo: number;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_COURSES_PER_CHECKOUT = 10;

/** Validate and narrow untrusted request input before anything else happens. */
export function parseCheckoutInput(raw: unknown): CheckoutInput {
  if (typeof raw !== "object" || raw === null) {
    throw new CheckoutError("Malformed request", "invalid_input");
  }
  const body = raw as Record<string, unknown>;

  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : null;

  if (fullName.length < 2 || fullName.length > 120) {
    throw new CheckoutError("A full name is required", "invalid_input");
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 200) {
    throw new CheckoutError("A valid email address is required", "invalid_input");
  }
  if (phone && phone.length > 40) {
    throw new CheckoutError("Phone number is too long", "invalid_input");
  }

  const slugsRaw = Array.isArray(body.courseSlugs) ? body.courseSlugs : [];
  const courseSlugs = [
    ...new Set(
      slugsRaw.filter(
        (s): s is string => typeof s === "string" && /^[a-z0-9-]{3,120}$/.test(s)
      )
    ),
  ];

  if (courseSlugs.length === 0) {
    throw new CheckoutError("Select at least one course", "invalid_input");
  }
  if (courseSlugs.length > MAX_COURSES_PER_CHECKOUT) {
    throw new CheckoutError("Too many courses in one payment", "invalid_input");
  }

  return { fullName, email, phone, courseSlugs };
}

/**
 * Price a basket from the catalogue.
 *
 * Requires both an approved price and a LearnWorlds course id. Demanding the id
 * here is what structurally prevents the failure AIBT is most concerned about —
 * a customer paying for something they cannot be given access to. If the id is
 * missing the sale is refused before any money moves, rather than becoming an
 * administrative problem afterwards.
 */
export async function priceBasket(
  store: Store,
  courseSlugs: readonly string[]
): Promise<{ items: NewOrderItem[]; totalKobo: number; titles: string[] }> {
  const items: NewOrderItem[] = [];
  const titles: string[] = [];
  let totalKobo = 0;

  for (const slug of courseSlugs) {
    const course = await store.getCourse(slug);
    if (!course) {
      throw new CheckoutError(`Unknown course: ${slug}`, "invalid_input");
    }
    if (!isPurchasable(course)) {
      throw new CheckoutError(
        `${course.title} is not available for online payment`,
        "unavailable"
      );
    }
    const amountKobo = toKoboAmount(course.approved_price_kobo);
    if (amountKobo === null) {
      throw new CheckoutError(`${course.title} has no approved price`, "unavailable");
    }
    const lmsCourseId = course.lms_course_id?.trim() || null;
    if (!lmsCourseId) {
      throw new CheckoutError(
        `${course.title} is not yet linked to the learning portal`,
        "unavailable"
      );
    }

    items.push({ courseSlug: slug, amountKobo, lmsCourseId });
    titles.push(course.title);
    totalKobo += amountKobo;
  }

  return { items, totalKobo, titles };
}

export async function startCheckout(
  deps: { store: Store; gateway: CredoGateway },
  input: CheckoutInput
): Promise<CheckoutStarted> {
  // Two independent gates. `paymentsEnabled` is the deliberate switch; the
  // configuration check makes it impossible to take money merely because someone
  // flipped that switch before Credo and LearnWorlds were in place.
  if (!paymentsEnabled) {
    throw new CheckoutError("Online payment is not enabled", "disabled");
  }
  const status = integrationStatus();
  if (!status.ready) {
    throw new CheckoutError(
      `Integration incomplete: ${status.missing.join(", ")}`,
      "not_configured"
    );
  }

  const { items, totalKobo } = await priceBasket(deps.store, input.courseSlugs);

  const customer = await deps.store.upsertCustomer({
    email: input.email,
    fullName: input.fullName,
    phone: input.phone ?? null,
  });

  const paymentReference = newPaymentReference();
  await deps.store.createOrders({
    customerId: customer.id,
    paymentReference,
    items,
  });

  const siteUrl = env.siteUrl!.startsWith("http")
    ? env.siteUrl!
    : `https://${env.siteUrl}`;

  const initiated = await deps.gateway.initiate({
    reference: paymentReference,
    amountKobo: totalKobo,
    email: input.email,
    fullName: input.fullName,
    // The result page takes only the reference. It re-verifies server-side, so a
    // customer editing this URL cannot fake a successful payment.
    callbackUrl: `${siteUrl.replace(/\/+$/, "")}/admissions/payment-result?ref=${encodeURIComponent(paymentReference)}`,
  });

  if (initiated.providerRef) {
    await deps.store.attachProviderRef(paymentReference, initiated.providerRef);
  }

  return {
    authorizationUrl: initiated.authorizationUrl,
    paymentReference,
    totalKobo,
  };
}
