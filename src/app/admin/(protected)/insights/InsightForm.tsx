"use client";

import { useActionState } from "react";
import { saveInsight, type InsightFormState } from "./actions";
import type { InsightDocument } from "@/server/insights";

/**
 * Add or edit an Insights document.
 *
 * Three fields carry the meaning: title, description, and the Papermark link the
 * download button points at. The file is never uploaded here — it lives on
 * Papermark, which is what performs the email authentication before serving it.
 */
export default function InsightForm({ existing }: { existing?: InsightDocument }) {
  const [state, formAction, pending] = useActionState<InsightFormState, FormData>(
    saveInsight,
    { error: null, saved: false }
  );

  const field =
    "mt-1 w-full border border-hairline px-3 py-2 text-sm text-charcoal focus:border-navy focus:outline-none";
  const label = "text-xs font-medium uppercase text-navy";

  return (
    <form action={formAction} className="border border-hairline bg-white p-6">
      <h2 className="font-serif text-lg font-semibold text-navy">
        {existing ? "Edit document" : "Add a document"}
      </h2>

      {existing && <input type="hidden" name="id" value={existing.id} />}

      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor={`title-${existing?.id ?? "new"}`} className={label}>
            Title
          </label>
          <input
            id={`title-${existing?.id ?? "new"}`}
            name="title"
            type="text"
            required
            minLength={3}
            maxLength={200}
            defaultValue={existing?.title ?? ""}
            className={field}
          />
        </div>

        <div>
          <label htmlFor={`description-${existing?.id ?? "new"}`} className={label}>
            Description
          </label>
          <textarea
            id={`description-${existing?.id ?? "new"}`}
            name="description"
            required
            minLength={3}
            maxLength={2000}
            rows={3}
            defaultValue={existing?.description ?? ""}
            className={field}
          />
          <p className="mt-1 text-[11px] text-charcoal/60">
            Shown under the title on the Insights page.
          </p>
        </div>

        <div>
          <label htmlFor={`downloadUrl-${existing?.id ?? "new"}`} className={label}>
            Papermark link
          </label>
          <input
            id={`downloadUrl-${existing?.id ?? "new"}`}
            name="downloadUrl"
            type="url"
            required
            maxLength={2000}
            placeholder="https://www.papermark.io/view/..."
            defaultValue={existing?.download_url ?? ""}
            className={field}
          />
          <p className="mt-1 text-[11px] text-charcoal/60">
            Must begin https://. The download button sends visitors here, where they
            complete authentication before the file is released.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`category-${existing?.id ?? "new"}`} className={label}>
              Category (optional)
            </label>
            <input
              id={`category-${existing?.id ?? "new"}`}
              name="category"
              type="text"
              maxLength={60}
              placeholder="Policy Note"
              defaultValue={existing?.category ?? ""}
              className={field}
            />
          </div>
          <div>
            <label htmlFor={`sortOrder-${existing?.id ?? "new"}`} className={label}>
              Order
            </label>
            <input
              id={`sortOrder-${existing?.id ?? "new"}`}
              name="sortOrder"
              type="number"
              min={-9999}
              max={9999}
              defaultValue={existing?.sort_order ?? 0}
              className={field}
            />
            <p className="mt-1 text-[11px] text-charcoal/60">
              Higher numbers appear first.
            </p>
          </div>
        </div>
      </div>

      {state.error && (
        <p
          role="alert"
          className="mt-4 border border-wine/30 bg-wine/5 px-3 py-2 text-sm text-wine"
        >
          {state.error}
        </p>
      )}
      {state.saved && !state.error && (
        <p className="mt-4 border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Saved.{!existing && " New documents start as drafts — publish it below."}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-5 rounded bg-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? "Saving…" : existing ? "Save changes" : "Add document"}
      </button>
    </form>
  );
}
