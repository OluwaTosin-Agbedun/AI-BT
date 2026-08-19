import Image from "next/image";
import Container from "@/components/ui/Container";
import ProgrammeFilterGrid from "@/components/ProgrammeFilterGrid";
import { loadPricing } from "@/server/catalogue";
import {
  certificateCourses,
  emergingProfessionalsCourses,
  filterTagOptions,
} from "@/data/programmes";
import { pageImages } from "@/data/images";

export const metadata = {
  title: "Certificate Courses — AIBT",
};

export default async function CertificateCoursesPage() {
  // Prices come from the catalogue that /admin/courses writes to. Nothing here
  // invents a figure: an unpriced course renders as "Price Coming Soon".
  const pricing = await loadPricing();

  const programmes = [...certificateCourses, ...emergingProfessionalsCourses];

  return (
    <>
      <section className="relative isolate border-b border-hairline bg-navy text-white overflow-hidden">
        {/* Photograph as the hero background, dimmed by a navy wash so the
            white copy stays legible across the full width. */}
        <Image
          src={pageImages.certificateCourses.src}
          alt={pageImages.certificateCourses.alt}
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
              Professional Certificate Courses
            </h1>
            <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-white/90">
              Short professional courses for working professionals, graduates and emerging leaders. Delivered online, physically or as blended cohorts, with practical assignments and a verifiable certificate on completion.
            </p>
          </div>
        </Container>
      </section>

      <section className="py-16 bg-white">
        <Container>
          <ProgrammeFilterGrid
            pricing={pricing}
            programmes={programmes}
            filterTags={filterTagOptions}
            collapsedItems={programmes.slice(0, 6)}
          />
        </Container>
      </section>
    </>
  );
}

