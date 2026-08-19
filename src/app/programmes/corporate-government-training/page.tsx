import Image from "next/image";
import Container from "@/components/ui/Container";
import DynamicForm from "@/components/forms/DynamicForm";
import type { FieldConfig } from "@/components/forms/DynamicForm";
import ProgrammeFilterGrid from "@/components/ProgrammeFilterGrid";
import { loadPricing } from "@/server/catalogue";
import { corporateGovernmentProgrammes, filterTagOptions } from "@/data/programmes";
import {
  Building2,
  Landmark,
  FileCheck,
  BookOpen,
  Users2,
  Award,
  BarChart,
  Monitor,
} from "lucide-react";
import { pageImages } from "@/data/images";

export const metadata = {
  title: "Corporate & Government Training — AIBT",
};

const proposalFields: FieldConfig[] = [
  { type: "text", name: "organisation", label: "Organisation Name", required: true },
  {
    type: "select",
    name: "sector",
    label: "Sector",
    required: true,
    options: [
      "State Government",
      "Federal MDA",
      "Corporate / Private Sector",
      "Development Partner / NGO",
      "Other",
    ],
  },
  { type: "number", name: "participants", label: "Number of Participants", required: true },
  {
    type: "select",
    name: "programmeArea",
    label: "Preferred Programme Area",
    required: true,
    options: [
      "Public Administration & Governance",
      "Procurement & Contract Management",
      "Public Finance, Accounting & Audit",
      "Leadership & Corporate Governance",
      "Digital Skills & Data Governance",
      "Custom / Not Sure Yet",
    ],
  },
  { type: "text", name: "location", label: "Location", required: true },
  {
    type: "select",
    name: "mode",
    label: "Online / Physical / Blended",
    required: true,
    options: ["Online", "Physical", "Blended"],
  },
  { type: "date", name: "expectedDate", label: "Expected Date", required: false },
  { type: "text", name: "contactPerson", label: "Contact Person", required: true },
  { type: "email", name: "email", label: "Email", required: true },
  { type: "tel", name: "phone", label: "Phone / WhatsApp", required: true },
];

const whatsIncluded = [
  { text: "Needs assessment & diagnostic", icon: FileCheck },
  { text: "Customised curriculum design", icon: BookOpen },
  { text: "Cohort training delivery", icon: Users2 },
  { text: "Assessment and certification", icon: Award },
  { text: "Post-training diagnostic report", icon: BarChart },
  { text: "Dedicated LMS portal access", icon: Monitor },
];

export default async function CorporateGovernmentTrainingPage() {
  // Prices come from the catalogue that /admin/courses writes to. Nothing here
  // invents a figure: an unpriced course renders as "Price Coming Soon".
  const pricing = await loadPricing();

  return (
    <>
      <section className="relative isolate border-b border-hairline bg-navy text-white overflow-hidden">
        {/* Photograph as the hero background, dimmed by a navy wash so the
            white copy stays legible across the full width. */}
        <Image
          src={pageImages.corporateGovernment.src}
          alt={pageImages.corporateGovernment.alt}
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
              Training for Governments, Agencies &amp; Organisations
            </h1>
            <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-white/90">
              AIBT designs and delivers tailored capacity-building training for ministries, departments, state agencies, corporate institutions and development partners across Nigeria and Africa.
            </p>
          </div>
        </Container>
      </section>

      <section className="py-16 bg-white">
        <Container>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="rounded-xl border border-hairline bg-offwhite/50 p-8 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="rounded bg-navy p-2 text-accent-soft">
                  <Landmark className="h-5 w-5" />
                </div>
                <h2 className="font-serif text-xl font-semibold text-navy">
                  Government &amp; Public Sector MDAs
                </h2>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-charcoal/90">
                For state governments, ministries, departments and agencies, we build closed cohorts through a relationship-led process with the Head of Service, Civil Service Commission, or commissioning ministry. The offer is a documented, assessed, cadre-based training ladder delivered through MITA Academy.
              </p>
            </div>

            <div className="rounded-xl border border-hairline bg-offwhite/50 p-8 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="rounded bg-navy p-2 text-accent-soft">
                  <Building2 className="h-5 w-5" />
                </div>
                <h2 className="font-serif text-xl font-semibold text-navy">
                  Corporate &amp; Private Organisations
                </h2>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-charcoal/90">
                For corporate institutions and private organisations, training is procured through a structured B2B agreement. The offer delivers applied leadership, governance and technical capability for staff, tailored specifically to your organizational objectives.
              </p>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-hairline bg-offwhite py-16">
        <Container>
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-gold">
              Full Lifecycle Engagement
            </span>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-navy">
              What&rsquo;s Included
            </h2>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {whatsIncluded.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.text}
                  className="flex items-center gap-3.5 rounded-xl border border-hairline bg-white p-4.5 shadow-sm transition hover:border-gold"
                >
                  <div className="rounded bg-navy/10 p-2.5 text-navy shrink-0">
                    <Icon className="h-5 w-5 text-gold" />
                  </div>
                  <span className="text-sm font-semibold text-navy">{item.text}</span>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      <section className="border-t border-hairline py-16 bg-white">
        <Container>
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-gold">
              Institutional Offerings
            </span>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-navy">
              Institutional Training Programmes
            </h2>
          </div>
          <div className="mt-8">
            <ProgrammeFilterGrid
            pricing={pricing} programmes={corporateGovernmentProgrammes} filterTags={filterTagOptions} />
          </div>
        </Container>
      </section>

      <section id="request-proposal" className="border-t border-hairline bg-offwhite py-16">
        <Container>
          <div className="max-w-3xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-gold">
              Custom Proposal
            </span>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-navy">
              Request Training Proposal
            </h2>
            <p className="mt-3 text-base leading-relaxed text-charcoal/90">
              Tell us about your organization and training needs. Our institutional training team will follow up promptly with a formal proposal and scope of work.
            </p>
          </div>
          <div className="mt-10 max-w-3xl rounded-xl border border-hairline bg-white p-8 shadow-sm">
            <DynamicForm
              fields={proposalFields}
              submitLabel="Request Training Proposal"
              successMessage="Your training proposal request has been received. Our institutional training team will contact you shortly."
            />
          </div>
        </Container>
      </section>
    </>
  );
}

