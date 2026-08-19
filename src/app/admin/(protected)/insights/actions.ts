"use server";

import { revalidatePath } from "next/cache";
import { currentAdmin } from "@/server/auth";
import {
  createInsight,
  deleteInsight,
  setInsightPublished,
  updateInsight,
  validateInsightInput,
} from "@/server/insights";

export interface InsightFormState {
  error: string | null;
  saved: boolean;
}

/**
 * Every action re-checks the session.
 *
 * The layout already gates the page, but a server action is its own endpoint: it
 * can be invoked directly without ever rendering that layout. Checking here is
 * what makes the write path actually protected rather than only the view.
 */
async function requireAdmin(): Promise<boolean> {
  try {
    return (await currentAdmin()) !== null;
  } catch {
    return false;
  }
}

function readForm(formData: FormData) {
  return {
    title: formData.get("title"),
    description: formData.get("description"),
    downloadUrl: formData.get("downloadUrl"),
    category: formData.get("category"),
    sortOrder: formData.get("sortOrder"),
  };
}

function parseId(formData: FormData): number | null {
  const raw = Number(formData.get("id"));
  return Number.isSafeInteger(raw) && raw > 0 ? raw : null;
}

export async function saveInsight(
  _previous: InsightFormState,
  formData: FormData
): Promise<InsightFormState> {
  if (!(await requireAdmin())) {
    return { error: "Your session has expired. Sign in again.", saved: false };
  }

  const parsed = validateInsightInput(readForm(formData));
  if (!parsed.ok) {
    return { error: parsed.error, saved: false };
  }

  try {
    const id = parseId(formData);
    if (id) {
      await updateInsight(id, parsed.value);
    } else {
      await createInsight(parsed.value);
    }
  } catch (error) {
    console.error("[AIBT] saving insight failed", error);
    return { error: "Could not save the document.", saved: false };
  }

  revalidatePath("/admin/insights");
  // The public page is statically cached, so it must be revalidated or the change
  // would not appear to visitors.
  revalidatePath("/insights");
  return { error: null, saved: true };
}

export async function togglePublished(formData: FormData): Promise<void> {
  if (!(await requireAdmin())) return;

  const id = parseId(formData);
  if (!id) return;

  await setInsightPublished(id, formData.get("publish") === "true");
  revalidatePath("/admin/insights");
  revalidatePath("/insights");
}

export async function removeInsight(formData: FormData): Promise<void> {
  if (!(await requireAdmin())) return;

  const id = parseId(formData);
  if (!id) return;

  await deleteInsight(id);
  revalidatePath("/admin/insights");
  revalidatePath("/insights");
}
