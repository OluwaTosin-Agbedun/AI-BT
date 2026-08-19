// Importing "server-only" makes the build fail if this module is ever pulled
// into a client component. That is a compile-time guarantee that none of these
// secrets can reach the browser, rather than a convention someone must remember.
import "server-only";

/**
 * Server configuration, read from the environment only.
 *
 * No value here has a real credential as a fallback, and nothing is prefixed
 * NEXT_PUBLIC_ (that prefix compiles a value into the browser bundle). Set these
 * in Vercel's project settings and in a local .env.local, which is git-ignored.
 *
 * Nothing throws at import time. A missing variable must not break the build or
 * take the marketing site down — it makes the integration report itself as not
 * ready, which is what keeps checkout closed.
 */
function read(name: string): string | null {
  const raw = process.env[name];
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  return value === "" ? null : value;
}

export const env = {
  databaseUrl: read("DATABASE_URL"),

  credo: {
    publicKey: read("CREDO_PUBLIC_KEY"),
    secretKey: read("CREDO_SECRET_KEY"),
    webhookSecret: read("CREDO_WEBHOOK_SECRET"),
    // Sandbox vs live is a configuration choice, never a code change.
    baseUrl: read("CREDO_BASE_URL"),
  },

  learnworlds: {
    school: read("LEARNWORLDS_SCHOOL_DOMAIN"),
    clientId: read("LEARNWORLDS_CLIENT_ID"),
    apiKey: read("LEARNWORLDS_API_KEY"),
  },

  resendApiKey: read("RESEND_API_KEY"),
  emailFrom: read("EMAIL_FROM"),
  adminEmail: read("ADMIN_EMAIL"),
  trainingManagerEmail: read("TRAINING_MANAGER_EMAIL"),

  // Absolute base URL, needed to build the return URL Credo redirects to.
  siteUrl: read("SITE_URL") ?? read("VERCEL_URL"),
} as const;

export interface IntegrationStatus {
  ready: boolean;
  missing: string[];
}

/**
 * Whether the payment/enrolment integration may run at all.
 *
 * AIBT's instruction is that the integration stays inactive until the Credo API,
 * approved prices and LearnWorlds access exist. This is the runtime half of that:
 * `paymentsEnabled` in src/config/payments.ts is the deliberate switch, and this
 * check makes it impossible to take money merely because someone flipped that
 * switch before the credentials were in place.
 *
 * Prices are not checked here — they are per course, enforced when a basket is
 * priced, so a course without an approved price cannot be sold even when
 * everything else is configured.
 */
export function integrationStatus(): IntegrationStatus {
  const missing: string[] = [];

  if (!env.databaseUrl) missing.push("DATABASE_URL");
  if (!env.credo.secretKey) missing.push("CREDO_SECRET_KEY");
  if (!env.credo.publicKey) missing.push("CREDO_PUBLIC_KEY");
  if (!env.credo.webhookSecret) missing.push("CREDO_WEBHOOK_SECRET");
  if (!env.credo.baseUrl) missing.push("CREDO_BASE_URL");
  if (!env.learnworlds.school) missing.push("LEARNWORLDS_SCHOOL_DOMAIN");
  if (!env.learnworlds.apiKey) missing.push("LEARNWORLDS_API_KEY");
  if (!env.learnworlds.clientId) missing.push("LEARNWORLDS_CLIENT_ID");
  if (!env.siteUrl) missing.push("SITE_URL");

  return { ready: missing.length === 0, missing };
}

/**
 * Whether transactional email can be sent.
 *
 * Kept out of `integrationStatus` on purpose: Resend is being configured later, and
 * a missing mail key must not block taking a payment. Receipts and activation mail
 * are best-effort — a failure is recorded against the order and can be resent —
 * whereas refusing the payment would lose the sale for no safety gain.
 */
export function emailConfigured(): boolean {
  return env.resendApiKey !== null && env.emailFrom !== null;
}

/**
 * Learner portal URL, derived from the configured LearnWorlds school.
 *
 * Deliberately no hardcoded fallback. A default here would mean activation emails
 * sending real learners to a guessed address — which is exactly how the wrong
 * domain (aibt.edu.ng rather than aibt.ng) got into this codebase. An unset school
 * yields null and the caller omits the link instead of inventing one.
 */
export function learnWorldsPortalUrl(): string | null {
  const school = env.learnworlds.school;
  if (!school) return null;
  return `https://${school.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
}

/**
 * Portal URL for emails, falling back to the site's own configured origin.
 *
 * Both sources come from the environment, so no domain is written into the code.
 * Returns null when neither is set, and the email omits the button.
 */
export function portalUrlForEmails(): string | null {
  const portal = learnWorldsPortalUrl();
  if (portal) return portal;

  const site = env.siteUrl;
  if (!site) return null;
  return site.startsWith("http") ? site.replace(/\/+$/, "") : `https://${site}`;
}
