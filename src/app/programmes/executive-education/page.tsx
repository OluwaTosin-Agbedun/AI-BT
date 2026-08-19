import Image from "next/image";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";
import ProgrammeFilterGrid from "@/components/ProgrammeFilterGrid";
import { loadPricing } from "@/server/catalogue";
import { executiveEducationCourses, filterTagOptions } from "@/data/programmes";
import { Shield, Briefcase, TrendingUp } from "lucide-react";
import { pageImages } from "@/data/images";

export const metadata = {
  title: "Executive Education — AIBT",
};

export default async function ExecutiveEducationPage() {
  // Prices come from the catalogue that /admin/courses writes to. Nothing here
  // invents a figure: an unpriced course renders as "Price Coming Soon".
  const pricing = await loadPricing();

  return (
    <>
      <section className="relative isolate border-b border-hairline bg-navy text-white overflow-hidden">
        {/* Photograph as the hero background, dimmed by a navy wash so the
            white copy stays legible across the full width. */}
        <Image
          src={pageImages.executiveEducation.src}
          alt={pageImages.executiveEducation.alt}
          fill
          sizes="100vw"
          className="object-cover object-center"
          priority
          referrerPolicy="no-referrer"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/85 to-navy/60"
        />

        <Container className="relative py-12 lg:py-16">
          <div className="max-w-3xl">
            <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">
              Executive Education
            </h1>
            <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-white/90">
              Programmes built for commissioners, permanent secretaries, directors and senior corporate executives making institution-level decisions in leadership, governance, strategy, public policy and digital transformation.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button href="#programmes" variant="secondary">
                Browse Executive Courses
              </Button>
              <Button href="/contact" variant="outline-light">
                Speak to Executive Admissions
              </Button>
            </div>
          </div>
        </Container>
      </section>

      {/* Pillars */}
      <section className="py-12 bg-offwhite border-b border-hairline">
        <Container>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div className="flex items-center gap-4 rounded-lg bg-white p-5 border border-hairline shadow-sm">
              <div className="rounded bg-navy/10 p-3 text-gold">
                <Shield className="h-6 w-6" />
              </div>
              <div>
                <p className="font-serif text-sm font-semibold text-navy">Boardroom Governance</p>
                <p className="text-xs text-charcoal/70">Fiduciary duty &amp; institutional stewardship</p>
              </div>
            </div>
            <div className="flex items-center gap-4 rounded-lg bg-white p-5 border border-hairline shadow-sm">
              <div className="rounded bg-navy/10 p-3 text-gold">
                <Briefcase className="h-6 w-6" />
              </div>
              <div>
                <p className="font-serif text-sm font-semibold text-navy">Strategic Reform</p>
                <p className="text-xs text-charcoal/70">Public policy &amp; organizational leadership</p>
              </div>
            </div>
            <div className="flex items-center gap-4 rounded-lg bg-white p-5 border border-hairline shadow-sm">
              <div className="rounded bg-navy/10 p-3 text-gold">
                <TrendingUp className="h-6 w-6" />
              </div>
              <div>
                <p className="font-serif text-sm font-semibold text-navy">Digital Transformation</p>
                <p className="text-xs text-charcoal/70">AI, data governance &amp; innovation</p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section id="programmes" className="py-16 bg-white">
        <Container>
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-gold">
              Executive Offerings
            </span>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-navy">
              Executive Programmes
            </h2>
          </div>
          <div className="mt-8">
            <ProgrammeFilterGrid
            pricing={pricing} programmes={executiveEducationCourses} filterTags={filterTagOptions} />
          </div>
        </Container>
      </section>

      <section className="border-t border-hairline bg-offwhite py-16">
        <Container>
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <h2 className="font-serif text-2xl font-semibold text-navy">
                Executive Investment &amp; Enrolment
              </h2>
              <p className="mt-3 text-base leading-relaxed text-charcoal/90">
                Executive Education fees vary by programme and cohort structure (open enrolment or dedicated institutional retreat). Speak to our admissions director for current pricing, cohort dates, and institutional arrangements.
              </p>
            </div>
            <div className="lg:col-span-4 flex justify-start lg:justify-end">
              <Button href="/contact">Enquire About Executive Cohorts</Button>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

