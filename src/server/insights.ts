import "server-only";
import { query, queryOne } from "@/server/db";

/**
 * Insights documents — CMS-managed publications on the public Insights page.
 *
 * The file itself is never stored by AIBT. Each row carries a link to an external
 * gated destination (Papermark), where the visitor completes email authentication
 * and the download is served. So this holds metadata only: no upload handling, no
 * storage cost, no access-control logic of AIBT's own, and no risk of serving a
 * document to someone who never authenticated.
 */

export interface InsightDocument {
  id: number;
  title: string;
  description: string;
  download_url: string;
  category: string | null;
  published: boolean;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

export interface InsightInput {
  title: string;
  description: string;
  downloadUrl: string;
  category: string | null;
  sortOrder: number;
}

/**
 * Validate a download URL.
 *
 * This value becomes an href the public clicks, so it is the one field an attacker
 * would most want to control. Only absolute https URLs are accepted: that rules
 * out `javascript:` (script execution in a visitor's browser), `data:` (inline
 * payloads) and plain http (a downgrade). The database enforces the https prefix
 * as well, so a value that bypassed this function still could not be stored.
 */
export function validateDownloadUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const value = raw.trim();
  if (value === "") return { ok: false, error: "A download link is required." };
  if (value.length > 2000) return { ok: false, error: "That link is too long." };

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return { ok: false, error: "Enter a full link, including https://" };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, error: "The link must start with https:// " };
  }
  if (!parsed.hostname.includes(".")) {
    return { ok: false, error: "That link does not have a valid domain." };
  }

  return { ok: true, url: parsed.toString() };
}

export function validateInsightInput(
  raw: Partial<Record<keyof InsightInput, unknown>>
): { ok: true; value: InsightInput } | { ok: false; error: string } {
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const description =
    typeof raw.description === "string" ? raw.description.trim() : "";
  const category =
    typeof raw.category === "string" && raw.category.trim() !== ""
      ? raw.category.trim().slice(0, 60)
      : null;

  if (title.length < 3 || title.length > 200) {
    return { ok: false, error: "Give the document a title of 3–200 characters." };
  }
  if (description.length < 3 || description.length > 2000) {
    return { ok: false, error: "Give the document a description of 3–2000 characters." };
  }

  const url = validateDownloadUrl(
    typeof raw.downloadUrl === "string" ? raw.downloadUrl : ""
  );
  if (!url.ok) return { ok: false, error: url.error };

  const sortOrderRaw = Number(raw.sortOrder ?? 0);
  const sortOrder = Number.isSafeInteger(sortOrderRaw)
    ? Math.max(-9999, Math.min(9999, sortOrderRaw))
    : 0;

  return {
    ok: true,
    value: { title, description, downloadUrl: url.url, category, sortOrder },
  };
}

const COLUMNS = `
  id, title, description, download_url, category, published, sort_order,
  created_at, updated_at
`;

/** What the public Insights page shows: published rows only. */
export async function listPublishedInsights(): Promise<InsightDocument[]> {
  return query<InsightDocument>(
    `SELECT ${COLUMNS} FROM insight_documents
      WHERE published
      ORDER BY sort_order DESC, created_at DESC`
  );
}

/** Everything, drafts included, for the CMS. */
export async function listAllInsights(): Promise<InsightDocument[]> {
  return query<InsightDocument>(
    `SELECT ${COLUMNS} FROM insight_documents
      ORDER BY published DESC, sort_order DESC, created_at DESC`
  );
}

export async function getInsight(id: number): Promise<InsightDocument | null> {
  return queryOne<InsightDocument>(
    `SELECT ${COLUMNS} FROM insight_documents WHERE id = $1`,
    [id]
  );
}

export async function createInsight(input: InsightInput): Promise<InsightDocument | null> {
  // New documents start unpublished, so nothing appears on the live site until it
  // is deliberately published.
  return queryOne<InsightDocument>(
    `INSERT INTO insight_documents
       (title, description, download_url, category, sort_order, published)
     VALUES ($1, $2, $3, $4, $5, FALSE)
     RETURNING ${COLUMNS}`,
    [input.title, input.description, input.downloadUrl, input.category, input.sortOrder]
  );
}

export async function updateInsight(id: number, input: InsightInput): Promise<void> {
  await query(
    `UPDATE insight_documents
        SET title = $2, description = $3, download_url = $4,
            category = $5, sort_order = $6
      WHERE id = $1`,
    [id, input.title, input.description, input.downloadUrl, input.category, input.sortOrder]
  );
}

export async function setInsightPublished(id: number, published: boolean): Promise<void> {
  await query(`UPDATE insight_documents SET published = $2 WHERE id = $1`, [
    id,
    published,
  ]);
}

export async function deleteInsight(id: number): Promise<void> {
  await query(`DELETE FROM insight_documents WHERE id = $1`, [id]);
}
