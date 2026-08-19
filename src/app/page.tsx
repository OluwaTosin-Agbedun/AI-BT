import Link from "next/link";
import Image from "next/image";
import Button from "@/components/ui/Button";
import Container from "@/components/ui/Container";
import ProgrammeFilterGrid from "@/components/ProgrammeFilterGrid";
import { loadPricing } from "@/server/catalogue";
import { allProgrammes, filterTagOptions, getHomeShowcase } from "@/data/programmes";
import { pageImages } from "@/data/images";
import {
  Award,
  Globe2,
  Users,
  Laptop,
  ShieldCheck,
  CheckCircle2,
  School,
  FileText,
  Users2,
  Scale,
  Receipt,
  Landmark,
  Cpu,
  ArrowRight,
} from "lucide-react";

const whyAibt = [
  {
    title: "Practical African Context",
    description: "Case studies and policy analysis grounded in real Nigerian and African institutional realities.",
    icon: Globe2,
  },
  {
    title: "Expert Practitioners & Faculty",
    description: "Faculty drawn directly from senior public service, policy, corporate leadership and technology.",
    icon: Users,
  },
  {
    title: "Flexible Delivery Modes",
    description: "Tailored online, physical and blended cohorts accommodating busy professional schedules.",
    icon: Laptop,
  },
  {
    title: "Verifiable Qualifications",
    description: "Backing by the Athena ecosystem and MITA accredited monotechnic education infrastructure.",
    icon: ShieldCheck,
  },
];

const learningSteps = [
  "Apply & Register",
  "Get Admitted",
  "Attend Classes",
  "Complete Assignments",
  "Receive QR Certificate",
  "Join Alumni Network",
];

const mitaCategories = [
  { name: "School Leadership", icon: School },
  { name: "Schedule Officers", icon: FileText },
  { name: "Middle Management", icon: Users2 },
  { name: "Directorate Leadership", icon: Award },
  { name: "Procurement Cadres", icon: Scale },
  { name: "Accounting & Audit", icon: Receipt },
  { name: "Public Administration", icon: Landmark },
  { name: "Digital Government", icon: Cpu },
];

export default async function Home() {
  // Prices come from the catalogue that /admin/courses writes to. Nothing here
  // invents a figure: an unpriced course renders as "Price Coming Soon".
  const pricing = await loadPricing();

  return (
    <>
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-navy">
        {/* Full-bleed photograph, dimmed by a navy wash so white copy stays
            legible across the whole width regardless of the crop. */}
        <Image
          src={pageImages.homeHero.src}
          alt={pageImages.homeHero.alt}
          fill
          sizes="100vw"
          className="object-cover object-center"
          priority
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/85 to-navy/60"
        />

        <Container className="relative py-9 lg:py-12">
          <div className="max-w-3xl">
            <h1 className="font-serif text-3xl font-semibold leading-tight text-white sm:text-4xl lg:text-[2.5rem]">
              Professional Education for Public Leadership, Business &amp; Technology
            </h1>
            <p className="mt-3.5 text-base leading-relaxed text-white/85">
              AIBT delivers accredited certificate courses, executive education and
              public-sector capacity training for professionals, civil servants and
              emerging leaders across Nigeria and Africa.
            </p>

            <div className="mt-5 flex flex-wrap gap-3 sm:gap-4">
              <Button href="/programmes/certificate-courses" variant="secondary">
                View Courses
              </Button>
              <Button href="/programmes/mita-academy" variant="outline-light">
                MITA Academy
              </Button>
              <Button
                href="/programmes/corporate-government-training"
                variant="outline-light"
              >
                Request Training Proposal
              </Button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/20 pt-4 text-xs font-medium text-white/80">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-accent-soft" />
                <span>QR-Verifiable Certificates</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-accent-soft" />
                <span>NBTE-Accredited Monotechnic Infrastructure</span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Featured Programmes */}
      <section className="bg-offwhite py-20">
        <Container>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gold">
                Curated Selection
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-navy">
                Latest Courses
              </h2>
            </div>
            <Link
              href="/programmes"
              className="inline-flex items-center gap-1 text-sm font-semibold text-wine hover:underline"
            >
              <span>View all courses directory</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <ProgrammeFilterGrid
            pricing={pricing}
            programmes={allProgrammes}
            filterTags={filterTagOptions}
            showSearch={true}
            collapsedItems={getHomeShowcase()}
          />
        </Container>
      </section>

      {/* MITA Academy Section */}
      <section className="border-y border-hairline py-20 bg-white">
        <Container>
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="text-xs font-semibold uppercase tracking-wider text-gold">
                Civil Service Cadre Ladder
              </span>
              <h2 className="mt-2 font-serif text-3xl font-semibold leading-tight text-navy">
                MITA Academy: Practical Training for Public Institutions
              </h2>
              <p className="mt-4 text-base leading-relaxed text-charcoal/90">
                MITA Academy provides structured certificate programmes for public servants, education leaders, administrators and state institutions. Programmes are designed for practical workplace application and can be delivered online, physically, or as state-wide cohorts.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button href="/programmes/mita-academy">
                  View MITA Academy
                </Button>
                <Button href="/programmes/corporate-government-training" variant="secondary">
                  Request State Cohort Proposal
                </Button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {mitaCategories.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.name}
                      href="/programmes/mita-academy"
                      className="flex items-center gap-3 rounded-lg border border-hairline bg-offwhite p-3.5 text-sm font-medium text-navy transition-all hover:border-gold hover:bg-white hover:shadow-sm"
                    >
                      <div className="rounded bg-navy/5 p-2 text-navy">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-xs sm:text-sm font-medium">{item.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Why AIBT */}
      <section className="py-20 bg-offwhite/50">
        <Container>
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-gold">
              Institutional Pillars
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-navy">
              Why AIBT
            </h2>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {whyAibt.map((point) => {
              const Icon = point.icon;
              return (
                <div
                  key={point.title}
                  className="rounded-xl border border-hairline bg-white p-6 shadow-sm"
                >
                  <div className="inline-flex rounded-lg bg-navy/10 p-3 text-navy">
                    <Icon className="h-6 w-6 text-navy" />
                  </div>
                  <h3 className="mt-4 font-serif text-lg font-semibold text-navy">
                    {point.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-charcoal/80">
                    {point.description}
                  </p>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Learning Experience */}
      <section className="py-20">
        <Container>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold">
            Structured Journey
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-navy">
            Learning Experience
          </h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-charcoal/90">
            Our courses combine lectures, case studies, simulations, assignments, peer discussion and practical projects.
          </p>
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
            {learningSteps.map((step, i) => (
              <div
                key={step}
                className="relative rounded-lg border border-hairline bg-white p-5 shadow-sm transition hover:border-gold"
              >
                <span className="font-serif text-xl font-bold text-gold">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="mt-2 text-sm font-semibold text-navy">{step}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Institutional Training */}
      <section className="border-t border-hairline bg-offwhite/80 py-20">
        <Container>
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="text-xs font-semibold uppercase tracking-wider text-gold">
                Custom Capacity Building
              </span>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-navy">
                Training for Governments, Agencies and Organisations
              </h2>
              <p className="mt-4 text-base leading-relaxed text-charcoal/90">
                AIBT designs and delivers tailored training for ministries, departments, agencies, state governments, companies and development partners.
              </p>
              <ul className="mt-6 grid grid-cols-1 gap-3 text-sm font-medium text-charcoal/90 sm:grid-cols-2">
                {[
                  "Needs assessment & diagnostic",
                  "Customised curriculum design",
                  "Cohort-based state delivery",
                  "Rigorous CBT assessment",
                  "Detailed post-training report",
                  "Dedicated LMS portal access",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-gold shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <Button href="/programmes/corporate-government-training">
                  Request Training Proposal
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-hairline shadow-md">
                <Image
                  src={pageImages.homeInstitutional.src}
                  alt={pageImages.homeInstitutional.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Apply */}
      <section className="border-t border-hairline bg-navy py-20 text-white">
        <Container>
          <div className="max-w-2xl">
            <h2 className="font-serif text-3xl font-semibold">
              Ready to begin your enrolment?
            </h2>
            <p className="mt-3 text-base text-white/80">
              Join working professionals, civil servants, and leaders gaining practical qualifications.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button href="/contact" variant="outline-light">
                Speak to Admissions
              </Button>
              <Button href="/admissions/fees" variant="outline-light">
                View Fees &amp; Pricing
              </Button>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

