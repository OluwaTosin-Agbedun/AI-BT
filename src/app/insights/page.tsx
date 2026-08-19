import { Eye } from "lucide-react";
import PageHero from "@/components/PageHero";
import Container from "@/components/ui/Container";
import { listPublishedInsights, type InsightDocument } from "@/server/insights";

export const metadata = {
  title: "Insights — AIBT",
};

// Rendered per request so a newly published document appears immediately. The
// admin actions also revalidate this path.
export const dynamic = "force-dynamic";

/**
 * Public Insights page.
 *
 * Each document is managed in the CMS at /admin/insights and its download button
 * links to Papermark, where the visitor completes email authentication and the file
 * is released. AIBT neither stores the file nor serves it, so there is no way for a
 * document to be fetched from here without going through that gate.
 */
function DocumentCard({ document }: { document: InsightDocument }) {
  return (
    <article className="flex h-full flex-col justify-between border border-hairline bg-white p-6 shadow-xs transition-all hover:border-gold/50 hover:shadow-md">
      <div>
        {document.category && (
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">
            {document.category}
          </p>
        )}
        <h2 className="mt-2 font-serif text-lg font-semibold leading-snug text-navy">
          {document.title}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-charcoal/80">
          {document.description}
        </p>
      </div>

      <div className="mt-6 border-t border-hairline/60 pt-4">
        <a
          href={document.download_url}
          target="_blank"
          /* noopener/noreferrer on any link leaving the site: without them the
             destination can reach back through window.opener, and the referrer
             would leak the page a visitor came from. */
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded bg-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy/90"
        >
          {/* Eye rather than a download arrow: the link opens the document in
              Papermark's viewer, so a download glyph would promise a file that
              does not arrive on click. */}
          <Eye className="h-3.5 w-3.5" />
          View
        </a>
      </div>
    </article>
  );
}

export default async function InsightsPage() {
  let documents: InsightDocument[] = [];
  try {
    documents = await listPublishedInsights();
  } catch {
    // If the database is unreachable the page still renders, showing the same
    // message as an empty library rather than an error.
    documents = [];
  }

  return (
    <>
      <PageHero
        eyebrow="Insights"
        title="Insights"
        body="Policy notes, research briefs, leadership essays and programme updates from AIBT faculty and partners."
      />
      <section className="py-16">
        <Container>
          {documents.length === 0 ? (
            <div className="border border-hairline bg-offwhite p-10 text-center">
              <p className="font-serif text-xl font-semibold text-navy">Coming Soon</p>
              <p className="mt-3 text-sm text-charcoal/80">
                AIBT Insights is launching soon. Check back for policy notes,
                research briefs and programme updates from our faculty and partners.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {documents.map((document) => (
                <DocumentCard key={document.id} document={document} />
              ))}
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
