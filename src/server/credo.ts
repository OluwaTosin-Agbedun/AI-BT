import "server-only";
import crypto from "node:crypto";
import { env } from "@/server/env";
import { toKoboAmount } from "@/config/prices";

/**
 * Credo payment gateway adapter.
 *
 * Everything provider-specific is confined to this file: the rest of the system
 * talks to the `CredoGateway` interface, so wiring the real API later is a change
 * here and nowhere else.
 *
 * ⚠ CONFIRM AGAINST CREDO'S DOCUMENTATION BEFORE GOING LIVE.
 * The request paths, field names and signature algorithm below follow the common
 * Nigerian-gateway conventions but have NOT been verified against Credo's own
 * specification, because it was not available when this was written. Each such
 * spot is marked `CONFIRM:`. Wrong field names fail loudly at the sandbox stage —
 * they cannot cause a silent mischarge, because nothing is granted until
 * `verify()` reports success and the amount matches what the server expected.
 *
 * Security properties that do NOT depend on the details being right:
 *   - the secret key never leaves the server (this module is server-only)
 *   - success is established by calling `verify()` server-side, never by trusting
 *     a browser redirect or a webhook body
 *   - the amount is compared against the server's own figure before fulfilment
 */

export interface InitiateInput {
  /** Our own reference; Credo echoes it back. */
  reference: string;
  amountKobo: number;
  email: string;
  fullName: string;
  /** Absolute URL Credo returns the customer to. */
  callbackUrl: string;
}

export interface InitiateResult {
  /** Credo-hosted page to send the customer to. Card details are entered there. */
  authorizationUrl: string;
  /** Credo's own reference, when supplied at initiation. */
  providerRef: string | null;
}

export type VerifiedStatus = "paid" | "failed" | "pending";

export interface VerifyResult {
  status: VerifiedStatus;
  /** Amount Credo says was actually charged, in kobo. */
  amountKobo: number | null;
  providerRef: string | null;
  /** Provider's own message, for the failure reason on the order. */
  message: string | null;
}

export interface CredoGateway {
  initiate(input: InitiateInput): Promise<InitiateResult>;
  verify(reference: string): Promise<VerifyResult>;
}

/** Thrown when Credo is unreachable or answers unusably. Never swallowed. */
export class CredoError extends Error {}

function requireConfig(): { baseUrl: string; secretKey: string } {
  if (!env.credo.baseUrl || !env.credo.secretKey) {
    throw new CredoError("Credo is not configured");
  }
  return { baseUrl: env.credo.baseUrl.replace(/\/+$/, ""), secretKey: env.credo.secretKey };
}

async function credoFetch(
  path: string,
  init: { method: "GET" | "POST"; body?: unknown }
): Promise<unknown> {
  const { baseUrl, secretKey } = requireConfig();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: init.method,
      headers: {
        // CONFIRM: Credo's auth header. Some gateways use `Authorization:
        // Bearer <key>`, others a bare `Authorization: <key>`.
        Authorization: secretKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      // A hung gateway must not hold a serverless function open indefinitely.
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch (cause) {
    throw new CredoError(`Credo request failed: ${path}`, { cause });
  }

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text === "" ? null : JSON.parse(text);
  } catch {
    throw new CredoError(`Credo returned non-JSON for ${path}`);
  }

  if (!response.ok) {
    // Deliberately does not include the response body: it can contain customer
    // data, and this message may reach a log.
    throw new CredoError(`Credo responded ${response.status} for ${path}`);
  }

  return parsed;
}

/** Read a nested field defensively from an unknown provider payload. */
function pick(source: unknown, ...path: string[]): unknown {
  let cursor: unknown = source;
  for (const key of path) {
    if (typeof cursor !== "object" || cursor === null) return undefined;
    cursor = (cursor as Record<string, unknown>)[key];
  }
  return cursor;
}

function firstString(source: unknown, paths: string[][]): string | null {
  for (const path of paths) {
    const value = pick(source, ...path);
    if (typeof value === "string" && value.trim() !== "") return value.trim();
  }
  return null;
}

export const credoGateway: CredoGateway = {
  async initiate(input) {
    // CONFIRM: endpoint path and request field names.
    const payload = await credoFetch("/transaction/initialize", {
      method: "POST",
      body: {
        amount: input.amountKobo,
        currency: "NGN",
        email: input.email,
        customerName: input.fullName,
        reference: input.reference,
        callbackUrl: input.callbackUrl,
      },
    });

    const authorizationUrl = firstString(payload, [
      ["data", "authorizationUrl"],
      ["data", "authorization_url"],
      ["data", "checkoutUrl"],
      ["authorizationUrl"],
    ]);

    if (!authorizationUrl) {
      throw new CredoError("Credo did not return a checkout URL");
    }
    // Never redirect a customer to a URL the provider did not vouch for over
    // https — an http or relative value here would be a downgrade.
    if (!authorizationUrl.startsWith("https://")) {
      throw new CredoError("Credo checkout URL was not https");
    }

    return {
      authorizationUrl,
      providerRef: firstString(payload, [
        ["data", "credoReference"],
        ["data", "transRef"],
        ["data", "reference"],
      ]),
    };
  },

  async verify(reference) {
    // CONFIRM: verification endpoint. This call — not the redirect the customer
    // arrives on — is what decides whether anything was paid.
    const payload = await credoFetch(
      `/transaction/${encodeURIComponent(reference)}/verify`,
      { method: "GET" }
    );

    const rawStatus =
      firstString(payload, [["data", "status"], ["status"]])?.toLowerCase() ?? "";

    // Anything not explicitly successful is treated as unpaid. An unrecognised
    // status must never fall through to "paid".
    const status: VerifiedStatus =
      rawStatus === "success" || rawStatus === "successful" || rawStatus === "paid"
        ? "paid"
        : rawStatus === "pending" || rawStatus === "processing"
          ? "pending"
          : "failed";

    const amountRaw = pick(payload, "data", "amount") ?? pick(payload, "amount");

    return {
      status,
      amountKobo: toKoboAmount(amountRaw),
      providerRef: firstString(payload, [
        ["data", "credoReference"],
        ["data", "transRef"],
        ["data", "reference"],
      ]),
      message: firstString(payload, [["message"], ["data", "message"]]),
    };
  },
};

/**
 * Verify a webhook signature.
 *
 * Computed over the exact raw request body — parsing then re-serialising would
 * change the bytes and break the comparison, which is why the route reads
 * `await request.text()` and passes it here untouched.
 *
 * `timingSafeEqual` is used rather than `===` so the comparison cannot be probed
 * one byte at a time by measuring response times.
 *
 * CONFIRM: Credo's signature header name and digest algorithm. sha512 over the
 * raw body is the common convention; override with CREDO_WEBHOOK_ALGO if Credo
 * specifies otherwise.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = env.credo.webhookSecret;
  if (!secret || !signatureHeader) return false;

  const algorithm = process.env.CREDO_WEBHOOK_ALGO?.trim() || "sha512";

  let expected: string;
  try {
    expected = crypto.createHmac(algorithm, secret).update(rawBody, "utf8").digest("hex");
  } catch {
    return false;
  }

  const provided = signatureHeader.trim().toLowerCase().replace(/^sha\d+=/, "");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");

  // Length must be compared first: timingSafeEqual throws on a length mismatch.
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Cryptographically random reference. Never sequential or guessable. */
export function newPaymentReference(): string {
  return `AIBT-${crypto.randomBytes(12).toString("hex").toUpperCase()}`;
}
