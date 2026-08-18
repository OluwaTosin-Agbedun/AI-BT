import { describe, expect, it, beforeAll } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Webhook signature verification and reference generation.
 *
 * The signature check is the authentication boundary for the webhook, so it is
 * tested directly rather than only through the handler.
 *
 * The module reads its secret from the environment when it loads, so the secret is
 * set before a dynamic import here.
 */
const SECRET = "test-webhook-secret-value";

let verifyWebhookSignature: (raw: string, sig: string | null) => boolean;
let newPaymentReference: () => string;

beforeAll(async () => {
  process.env.CREDO_WEBHOOK_SECRET = SECRET;
  const mod = await import("@/server/credo");
  verifyWebhookSignature = mod.verifyWebhookSignature;
  newPaymentReference = mod.newPaymentReference;
});

const sign = (body: string, secret = SECRET, algo = "sha512") =>
  crypto.createHmac(algo, secret).update(body, "utf8").digest("hex");

describe("verifyWebhookSignature", () => {
  const body = JSON.stringify({ event: "transaction.successful", data: { reference: "AIBT-1" } });

  it("accepts a correctly signed body", () => {
    expect(verifyWebhookSignature(body, sign(body))).toBe(true);
  });

  it("accepts a signature carrying an algorithm prefix", () => {
    expect(verifyWebhookSignature(body, `sha512=${sign(body)}`)).toBe(true);
  });

  it("rejects a body that was altered after signing", () => {
    const signature = sign(body);
    const tampered = body.replace("AIBT-1", "AIBT-2");
    expect(verifyWebhookSignature(tampered, signature)).toBe(false);
  });

  it("rejects a signature made with the wrong secret", () => {
    expect(verifyWebhookSignature(body, sign(body, "not-the-secret"))).toBe(false);
  });

  it("rejects a missing or empty signature", () => {
    expect(verifyWebhookSignature(body, null)).toBe(false);
    expect(verifyWebhookSignature(body, "")).toBe(false);
  });

  it("rejects a signature of the wrong length without throwing", () => {
    // timingSafeEqual throws on length mismatch, so this must be handled before
    // the comparison rather than surfacing as a 500.
    expect(() => verifyWebhookSignature(body, "abc123")).not.toThrow();
    expect(verifyWebhookSignature(body, "abc123")).toBe(false);
  });
});

describe("newPaymentReference", () => {
  it("produces the documented shape", () => {
    expect(newPaymentReference()).toMatch(/^AIBT-[A-F0-9]{24}$/);
  });

  it("does not repeat", () => {
    const refs = new Set(Array.from({ length: 500 }, () => newPaymentReference()));
    expect(refs.size).toBe(500);
  });
});

describe("course catalogue seed", () => {
  const root = path.resolve(__dirname, "../..");
  const programmes = fs.readFileSync(
    path.join(root, "src/data/programmes.ts"),
    "utf8"
  );
  const seed = fs.readFileSync(path.join(root, "db/002_seed_courses.sql"), "utf8");

  const programmeSlugs = [...programmes.matchAll(/^\s{4}slug: "([^"]+)"/gm)].map(
    (m) => m[1]
  );
  const seededSlugs = [...seed.matchAll(/^\s{2}\('([^']+)'/gm)].map((m) => m[1]);

  it("covers all 34 courses", () => {
    expect(programmeSlugs).toHaveLength(34);
    expect(seededSlugs).toHaveLength(34);
  });

  it("matches the course data exactly, so no course is missing a row", () => {
    expect([...seededSlugs].sort()).toEqual([...programmeSlugs].sort());
  });

  it("ships no price and no LearnWorlds id", () => {
    // Nothing is purchasable until AIBT approves a price, and the seed must not
    // smuggle one in.
    expect(seed).not.toMatch(/approved_price_kobo[^)]*\d/);
    const rows = seed.match(/^\s{2}\('.*$/gm) ?? [];
    for (const row of rows) {
      expect(row).toMatch(/NULL, NULL, (TRUE|FALSE)\)/);
    }
  });

  it("marks exactly the six corporate programmes as quote-only", () => {
    const quoteOnly = (seed.match(/NULL, NULL, TRUE\)/g) ?? []).length;
    expect(quoteOnly).toBe(6);
  });
});
