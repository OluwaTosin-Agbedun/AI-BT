import { listAllInsights, type InsightDocument } from "@/server/insights";
import InsightForm from "./InsightForm";
import { removeInsight, togglePublished } from "./actions";

export const metadata = {
  title: "Insights documents — AIBT administration",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * CMS for the public Insights page.
 *
 * Manages title, description and the Papermark link for each document. Drafts are
 * held back until published, so nothing reaches the live page by accident.
 */
function DocumentRow({ document }: { document: InsightDocument }) {
  return (
    <div className="border border-hairline bg-white">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline/60 p-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                document.published
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-gold/10 text-navy"
              }`}
            >
              {document.published ? "published" : "draft"}
            </span>
            {document.category && (
              <span className="rounded bg-navy/5 px-2 py-0.5 text-[11px] font-semibold text-navy/80">
                {document.category}
              </span>
            )}
            <span className="text-[11px] text-charcoal/60">order {document.sort_order}</span>
          </div>

          <h3 className="mt-2 font-serif text-base font-semibold text-navy">
            {document.title}
          </h3>
          <p className="mt-1 text-sm text-charcoal/80">{document.description}</p>
          {/* Shown as text, not as a link: an admin list should not invite a click
              through to an unverified external destination. */}
          <p className="mt-2 break-all font-mono text-[11px] text-charcoal/60">
            {document.download_url}
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-2">
          <form action={togglePublished}>
            <input type="hidden" name="id" value={document.id} />
            <input type="hidden" name="publish" value={document.published ? "false" : "true"} />
            <button
              type="submit"
              className="w-full rounded bg-navy px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-navy/90"
            >
              {document.published ? "Unpublish" : "Publish"}
            </button>
          </form>

          <form action={removeInsight}>
            <input type="hidden" name="id" value={document.id} />
            <button
              type="submit"
              className="w-full rounded border border-wine/40 px-3 py-1.5 text-[11px] font-semibold text-wine hover:bg-wine/5"
            >
              Delete
            </button>
          </form>
        </div>
      </div>

      <details className="p-4">
        <summary className="cursor-pointer text-xs font-semibold text-navy">
          Edit
        </summary>
        <div className="mt-4">
          <InsightForm existing={document} />
        </div>
      </details>
    </div>
  );
}

export default async function AdminInsightsPage() {
  let documents: InsightDocument[] = [];
  let dbError: string | null = null;

  try {
    documents = await listAllInsights();
  } catch (error) {
    dbError = error instanceof Error ? error.message : "Database unavailable";
  }

  const published = documents.filter((d) => d.published).length;

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="font-serif text-2xl font-semibold text-navy">
        Insights documents
      </h1>
      <p className="mt-1 text-sm text-charcoal/70">
        Publications listed on the public Insights page. {published} published,{" "}
        {documents.length - published} draft.
      </p>

      <div className="mt-4 border border-hairline bg-offwhite/60 p-4 text-[13px] leading-relaxed text-charcoal/80">
        Documents are not uploaded here. Put the file on Papermark, copy its share
        link, and paste it below — the download button sends visitors there, where
        they enter their email before the file is released. AIBT stores only the
        title, description and link.
      </div>

      {dbError && (
        <div className="mt-6 border border-wine/30 bg-wine/5 p-4 text-sm text-wine">
          Database unavailable: {dbError}. Run <code>node scripts/migrate.mjs</code>.
        </div>
      )}

      <div className="mt-8">
        <InsightForm />
      </div>

      <section className="mt-10 space-y-4">
        <h2 className="font-serif text-lg font-semibold text-navy">
          All documents ({documents.length})
        </h2>

        {documents.length === 0 && !dbError ? (
          <p className="border border-hairline bg-white p-6 text-center text-sm text-charcoal/60">
            Nothing yet. Add the first document above.
          </p>
        ) : (
          documents.map((document) => (
            <DocumentRow key={document.id} document={document} />
          ))
        )}
      </section>
    </main>
  );
}
