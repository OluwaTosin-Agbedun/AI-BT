import Link from "next/link";
import Image from "next/image";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";
import ProgrammeFilterGrid from "@/components/ProgrammeFilterGrid";
import { loadPricing } from "@/server/catalogue";
import { mitaAcademyCourses, filterTagOptions } from "@/data/programmes";
import {
  School,
  FileText,
  Users2,
  Award,
  Scale,
  CheckCircle2,
  QrCode,
  Laptop,
  MessageSquare,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { pageImages } from "@/data/images";

export const metadata = {
  title: "MITA Academy — AIBT",
};

const cadres = [
  {
    name: "School Leaders",
    detail: "Head teachers, principals and school administrators",
    icon: School,
  },
  {
    name: "Schedule Officers",
    detail: "Junior-to-mid cadre civil servants, typically Level 8–12",
    icon: FileText,
  },
  {
    name: "Middle Management",
    detail: "Supervisory civil servants, typically Level 12–14",
    icon: Users2,
  },
  {
    name: "Directorate Leadership",
    detail: "Directors and senior civil servants, typically Level 15–17",
    icon: Award,
  },
  {
    name: "Technical Cadres",
    detail: "Procurement, accounting and audit officers",
    icon: Scale,
  },
];

const deliveryFeatures = [
  { text: "Structured online learning modules & study guides", icon: Laptop },
  { text: "Dedicated WhatsApp cohort support & progress nudges", icon: MessageSquare },
  { text: "Recorded video lessons & live interactive masterclasses", icon: Clock },
  { text: "Computer-based testing (CBT) for objective evaluation", icon: ShieldCheck },
  { text: "A verifiable, QR-coded certificate on graduation", icon: QrCode },
];

export default async function MitaAcademyPage() {
  // Prices come from the catalogue that /admin/courses writes to. Nothing here
  // invents a figure: an unpriced course renders as "Price Coming Soon".
  const pricing = await loadPricing();

  return (
    <>
      {/* Visual Header */}
      <section className="relative isolate border-b border-hairline bg-navy text-white overflow-hidden">
        {/* Photograph as the hero background, dimmed by a navy wash so the
            white copy stays legible across the full width. */}
        <Image
          src={pageImages.mitaAcademy.src}
          alt={pageImages.mitaAcademy.alt}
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
              A Cadre-Based Training Ladder for Public Institutions
            </h1>
            <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-white/90">
              MITA Academy is a career-linked capability programme for school leaders, administrators and civil servants from Level 8 to Level 17, plus technical cadres in procurement, audit and finance — a structured, assessed training ladder tied to a verifiable qualification.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button href="#courses" variant="secondary">
                View MITA Academy Courses
              </Button>
              <Button href="/programmes/corporate-government-training" variant="outline-light">
                Request State Cohort Proposal
              </Button>
            </div>
          </div>
        </Container>
      </section>

      {/* Cadre ladder */}
      <section className="py-16 bg-white">
        <Container>
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-gold">
              Civil Service Ladder
            </span>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-navy">
              Built Around the Cadres You Serve
            </h2>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {cadres.map((cadre) => {
              const Icon = cadre.icon;
              return (
                <div key={cadre.name} className="flex flex-col rounded-xl border border-hairline bg-offwhite/50 p-5 shadow-sm transition hover:border-gold">
                  <div className="inline-flex rounded-lg bg-navy/10 p-2.5 text-navy w-fit">
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="mt-4 font-serif text-base font-semibold text-navy">
                    {cadre.name}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-charcoal/80">{cadre.detail}</p>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Delivery model */}
      <section className="bg-offwhite py-16 border-y border-hairline">
        <Container>
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="text-xs font-semibold uppercase tracking-wider text-gold">
                Blended Methodology
              </span>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-navy">
                A Career-Linked Capability Model
              </h2>
              <p className="mt-4 text-base leading-relaxed text-charcoal/90">
                MITA Academy is delivered through flexible blended learning designed specifically for civil servants balancing rigorous training with active public duty. Every certificate is independently verifiable via unique QR verification code.
              </p>
              <p className="mt-4 text-sm font-medium text-navy">
                Available for individual civil servant enrolment and state/institutional cohort partnerships.
              </p>
            </div>
            <div className="lg:col-span-6">
              <ul className="space-y-3">
                {deliveryFeatures.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.text} className="flex items-center gap-3.5 rounded-lg border border-hairline bg-white p-4 text-sm font-medium text-navy shadow-sm">
                      <div className="rounded bg-navy/10 p-2 text-gold shrink-0">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span>{item.text}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      {/* Courses */}
      <section id="courses" className="py-16 bg-white">
        <Container>
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-gold">
              Active Offerings
            </span>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-navy">
              MITA Academy Certificates
            </h2>
          </div>
          <div className="mt-8">
            <ProgrammeFilterGrid
            pricing={pricing} programmes={mitaAcademyCourses} filterTags={filterTagOptions} />
          </div>
        </Container>
      </section>

      <section className="border-t border-hairline bg-offwhite py-12">
        <Container>
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-gold shrink-0" />
            <p className="max-w-3xl text-sm text-charcoal/80">
              MITA Academy works with individual civil servants and with state and institutional cohorts. Programme details, including state-specific delivery arrangements, are confirmed directly with{" "}
              <Link href="/programmes/corporate-government-training" className="font-semibold text-wine underline hover:text-navy">
                our institutional training team
              </Link>
              .
            </p>
          </div>
        </Container>
      </section>
    </>
  );
}

