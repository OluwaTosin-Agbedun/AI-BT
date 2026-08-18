import "server-only";
import { env } from "@/server/env";

/**
 * LearnWorlds enrolment service.
 *
 * LearnWorlds owns course content, learner progress, communities and
 * certificates. This adapter does exactly two things — resolve a learner account
 * and grant access to a course — and stores nothing about learning itself.
 *
 * ⚠ Temporary test configuration. Credentials come from the environment and point
 * at whatever school is configured, so this can be exercised against a test school
 * before touching production. Paths and field names marked `CONFIRM:` follow
 * LearnWorlds' documented v2 admin API shape but have not been verified against
 * the specific school, so treat the first sandbox run as the verification.
 */

export interface ResolvedUser {
  userId: string;
  /** True when this call created the account; false for a returning learner. */
  created: boolean;
}

export interface LearnWorldsService {
  /**
   * Find the learner by email, creating them only if absent.
   *
   * Email is the identity key, matched case-insensitively, so a returning learner
   * buying a second course is enrolled under their existing account and keeps
   * their progress, certificates and community history.
   */
  findOrCreateUser(input: { email: string; fullName: string }): Promise<ResolvedUser>;

  /** Grant access to a course. Must tolerate being called twice for the same pair. */
  enrol(input: { userId: string; lmsCourseId: string }): Promise<void>;
}

export class LearnWorldsError extends Error {}

function requireConfig(): { base: string; clientId: string; apiKey: string } {
  const { school, clientId, apiKey } = env.learnworlds;
  if (!school || !clientId || !apiKey) {
    throw new LearnWorldsError("LearnWorlds is not configured");
  }
  const host = school.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return { base: `https://${host}/admin/api/v2`, clientId, apiKey };
}

async function lwFetch(
  path: string,
  init: { method: "GET" | "POST"; body?: unknown; allow404?: boolean }
): Promise<{ status: number; data: unknown }> {
  const { base, clientId, apiKey } = requireConfig();

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method: init.method,
      headers: {
        // CONFIRM: LearnWorlds requires both the bearer token and the client id.
        Authorization: `Bearer ${apiKey}`,
        "Lw-Client": clientId,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch (cause) {
    throw new LearnWorldsError(`LearnWorlds request failed: ${path}`, { cause });
  }

  const text = await response.text();
  let data: unknown = null;
  try {
    data = text === "" ? null : JSON.parse(text);
  } catch {
    data = null;
  }

  if (response.status === 404 && init.allow404) {
    return { status: 404, data: null };
  }

  if (!response.ok) {
    // No response body in the message: it may contain learner personal data.
    throw new LearnWorldsError(`LearnWorlds responded ${response.status} for ${path}`);
  }

  return { status: response.status, data };
}

function readUserId(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null) return null;
  const record = payload as Record<string, unknown>;
  const candidates = [record.id, record.user_id, (record.data as Record<string, unknown>)?.id];
  for (const value of candidates) {
    if (typeof value === "string" && value.trim() !== "") return value.trim();
    if (typeof value === "number") return String(value);
  }
  return null;
}

export const learnWorldsService: LearnWorldsService = {
  async findOrCreateUser({ email, fullName }) {
    const normalised = email.trim().toLowerCase();

    // CONFIRM: lookup-by-email path. Checked first so a returning learner is
    // never duplicated — that would split their progress across two accounts.
    const existing = await lwFetch(`/users/${encodeURIComponent(normalised)}`, {
      method: "GET",
      allow404: true,
    });

    if (existing.status !== 404) {
      const userId = readUserId(existing.data);
      if (userId) return { userId, created: false };
    }

    // CONFIRM: user creation path and field names.
    const created = await lwFetch("/users", {
      method: "POST",
      body: { email: normalised, username: fullName.trim() },
    });

    const userId = readUserId(created.data);
    if (!userId) {
      throw new LearnWorldsError("LearnWorlds did not return a user id");
    }
    return { userId, created: true };
  },

  async enrol({ userId, lmsCourseId }) {
    // CONFIRM: enrolment path and payload.
    //
    // Enrolling an already-enrolled learner must not be an error: fulfilment may
    // legitimately retry after a transient failure, and the caller's own
    // idempotency (the unique index on the order) is what prevents a second seat
    // being granted. A conflict here means the desired state already holds.
    try {
      await lwFetch(`/users/${encodeURIComponent(userId)}/enrollment`, {
        method: "POST",
        body: { productId: lmsCourseId, productType: "course", justification: "AIBT website purchase" },
      });
    } catch (error) {
      if (error instanceof LearnWorldsError && /\b409\b/.test(error.message)) {
        return;
      }
      throw error;
    }
  },
};
