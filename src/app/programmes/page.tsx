import Link from "next/link";
import Image from "next/image";
import Container from "@/components/ui/Container";
import { pageImages } from "@/data/images";
import {
  certificateCourses,
  emergingProfessionalsCourses,
  mitaAcademyCourses,
  executiveEducationCourses,
  corporateGovernmentProgrammes,
  allProgrammes,
} from "@/data/programmes";
import { ArrowRight, BookOpen, School, Award, Landmark } from "lucide-react";

export const metadata = {
  title: "Course Directory — AIBT",
  description:
    "Browse the AIBT course directory by category — professional certificates, MITA Academy, executive education, and corporate and government training.",
};

// Counts come from the data itself so the directory can never drift out of step
// with the catalogue. Emerging-professional courses have no page of their own —
// ProgrammeCard routes them to the certificate-courses page — so they are folded
// into that entry rather than implying a fifth destination.
const categories = [
  {
    title: "Professional Certificate Courses",
    href: "/programmes/certificate-courses",
    icon: BookOpen,
    count: certificateCourses.length + emergingProfessionalsCourses.length,
    audience: "Working professionals, graduates and emerging leaders",
    description:
      "Short, practical certificate courses delivered online, physically or as blended cohorts, each ending in a verifiable certificate.",
  },
  {
    title: "MITA Academy",
    href: "/programmes/mita-academy",
    icon: School,
    count: mitaAcademyCourses.length,
    audience: "Public institutions, schools and civil service teams",
    description:
      "Institution-focused training for ministries, departments, agencies and school leadership on administration and service delivery.",
  },
  {
    title: "Executive Education",
    href: "/programmes/executive-education",
    icon: Award,
    count: executiveEducationCourses.length,
    audience: "Commissioners, permanent secretaries and senior executives",
    description:
      "Senior-level programmes on leadership, governance, strategy and digital transformation for institution-level decision makers.",
  },
  {
    title: "Corporate & Government Training",
    href: "/programmes/corporate-government-training",
    icon: Landmark,
    count: corporateGovernmentProgrammes.length,
    audience: "Organisations commissioning training for their teams",
    description:
      "Customised cohorts designed around an organisation's own mandate, delivered in-house or at an AIBT facility.",
  },
];

export default function ProgrammeDirectoryPage() {
  return (
    <>
      <section className="relative isolate border-b border-hairline bg-navy text-white overflow-hidden">
        {/* Photograph as the hero background, dimmed by a navy wash so the
            white copy stays legible across the full width. */}
        <Image
          src={pageImages.directory.src}
          alt={pageImages.directory.alt}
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
              Which courses are you looking for?
            </h1>
            <p className="mt-5 text-base sm:text-lg leading-relaxed text-white/90">
              AIBT runs {allProgrammes.length} courses across four distinct categories, each built
              for a different audience. Choose the category that fits you to see its full course
              list, fees and intake details.
            </p>
          </div>
        </Container>
      </section>

      <section className="bg-white py-16">
        <Container>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {categories.map((category) => {
              const Icon = category.icon;
              return (
                <Link
                  key={category.href}
                  href={category.href}
                  className="group flex h-full flex-col rounded-xl border border-hairline bg-white p-6 shadow-xs transition-all hover:border-gold/50 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-navy/5 text-navy">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-md bg-navy/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-navy/80">
                      {category.count} {category.count === 1 ? "course" : "courses"}
                    </span>
                  </div>

                  <h2 className="mt-4 font-serif text-xl font-semibold leading-snug text-navy">
                    {category.title}
                  </h2>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-gold">
                    {category.audience}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-charcoal/80">
                    {category.description}
                  </p>

                  <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-wine group-hover:underline">
                    Browse {category.count} courses
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="mt-10 rounded-xl border border-hairline bg-offwhite/50 p-6 text-center">
            <p className="text-base font-semibold text-navy">Not sure which category fits?</p>
            <p className="mx-auto mt-1 max-w-2xl text-sm text-charcoal/70">
              Tell us your role and what you want to achieve, and admissions will point you to the
              right cohort.
            </p>
            <Link
              href="/contact"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy/90"
            >
              Speak to Admissions
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}
