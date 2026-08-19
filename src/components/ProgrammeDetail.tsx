import Image from "next/image";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";
import type { Programme } from "@/data/programmes";
import {
  Clock,
  Laptop,
  CreditCard,
  Award,
  Calendar,
  CheckCircle2,
  Mail,
} from "lucide-react";
import { pageImages } from "@/data/images";
import { PRICE_COMING_SOON_LABEL } from "@/config/payments";
import { formatNairaFromKobo } from "@/config/prices";
import { loadPricing } from "@/server/catalogue";

export default async function ProgrammeDetail({ programme }: { programme: Programme }) {
  // Read this course's price from the catalogue that /admin/courses writes to.
  // Nothing is priced in code, so an unpriced course simply has no figure to show.
  const pricing = (await loadPricing())[programme.slug];
  // Institutional means the corporate/government track, and nothing else.
  // This used to also treat any fee containing "request" as institutional, but
  // every course carries "Fee available on request", so certificate, MITA and
  // executive courses were all misclassified: their detail page offered
  // "Request Quote" and sent visitors to the Corporate & Government Training
  // page instead of staying with the course they were reading about.
  const isInstitutional = programme.track === "corporate";

  // Buyable only when the catalogue says so: payments on, an approved price, and a
  // LearnWorlds course id. The last is what stops anyone paying for a course that
  // cannot yet be delivered.
  const canBuy =
    !isInstitutional && pricing?.purchasable === true && pricing.priceKobo !== null;

  const primaryHref = isInstitutional
    ? "/programmes/corporate-government-training#request-proposal"
    : `/admissions/checkout?course=${programme.slug}`;

  const primaryLabel = isInstitutional ? "Request Quote" : "Enrol & Pay";

  // Institutional programmes route to a proposal request, not checkout, so the
  // payment switch leaves them alone.
  const priceComingSoon = !isInstitutional && !canBuy;

  // Show the approved figure once there is one; otherwise the course's own
  // "Fee available on request" wording stands.
  const feeDisplay =
    canBuy && pricing?.priceKobo != null
      ? formatNairaFromKobo(pricing.priceKobo)
      : programme.fee;

  return (
    <Container className="py-12 lg:py-16">
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-xs font-semibold text-navy">
              <Clock className="h-3.5 w-3.5 text-gold" />
              {programme.duration}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-offwhite px-3 py-1 text-xs font-medium text-charcoal">
              <Laptop className="h-3.5 w-3.5 text-navy" />
              {programme.mode}
            </span>
          </div>

          <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight text-navy sm:text-4xl">
            {programme.title}
          </h1>

          <div className="relative mt-8 aspect-[16/9] w-full overflow-hidden rounded-xl border border-hairline shadow-md bg-offwhite">
            <Image
              src={pageImages.programmeDetail.src}
              alt={pageImages.programmeDetail.alt}
              fill
              sizes="(max-width: 1024px) 100vw, 65vw"
              className="object-cover"
              priority
              referrerPolicy="no-referrer"
            />
          </div>

          <section className="mt-10">
            <h2 className="font-serif text-2xl font-semibold text-navy">Overview</h2>
            <p className="mt-3 text-base leading-relaxed text-charcoal/90">
              {programme.overview}
            </p>
          </section>

          <section className="mt-8">
            <h2 className="font-serif text-2xl font-semibold text-navy">
              Who Should Attend
            </h2>
            <p className="mt-3 text-base leading-relaxed text-charcoal/90">
              {programme.audience}
            </p>
          </section>

          <section className="mt-8">
            <h2 className="font-serif text-2xl font-semibold text-navy">
              Learning Outcomes
            </h2>
            <ul className="mt-4 space-y-3">
              {programme.outcomes.map((outcome) => (
                <li key={outcome} className="flex gap-3 text-base leading-relaxed text-charcoal/90">
                  <CheckCircle2 className="h-5 w-5 text-gold shrink-0 mt-0.5" />
                  <span>{outcome}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-10">
            <h2 className="font-serif text-2xl font-semibold text-navy">Modules &amp; Curriculum</h2>
            <ol className="mt-4 space-y-3">
              {programme.modules.map((module, i) => (
                <li key={module} className="flex gap-3.5 rounded-lg border border-hairline bg-offwhite/50 p-4 text-base leading-relaxed text-charcoal/90">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-semibold text-accent-soft">
                    {i + 1}
                  </span>
                  <span>{module}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="rounded-xl border border-hairline bg-white p-6 shadow-sm lg:col-span-4 lg:sticky lg:top-24 lg:h-fit">
          <p className="text-xs font-semibold uppercase tracking-wider text-gold">
            Programme Summary
          </p>
          <dl className="mt-4 space-y-4 text-sm divide-y divide-hairline">
            <div className="pt-2">
              <dt className="flex items-center gap-2 font-medium text-navy">
                <Clock className="h-4 w-4 text-gold" />
                Duration
              </dt>
              <dd className="mt-1 text-charcoal/80 font-medium pl-6">{programme.duration}</dd>
            </div>
            <div className="pt-3">
              <dt className="flex items-center gap-2 font-medium text-navy">
                <Laptop className="h-4 w-4 text-gold" />
                Delivery Mode
              </dt>
              <dd className="mt-1 text-charcoal/80 font-medium pl-6">{programme.mode}</dd>
            </div>
            <div className="pt-3">
              <dt className="flex items-center gap-2 font-medium text-navy">
                <CreditCard className="h-4 w-4 text-gold" />
                Fee Investment
              </dt>
              <dd className="mt-1 text-charcoal/80 font-semibold pl-6">{feeDisplay}</dd>
            </div>
            <div className="pt-3">
              <dt className="flex items-center gap-2 font-medium text-navy">
                <Award className="h-4 w-4 text-gold" />
                Certificate Awarded
              </dt>
              <dd className="mt-1 text-charcoal/80 font-medium pl-6">{programme.certificateAwarded}</dd>
            </div>
            <div className="pt-3">
              <dt className="flex items-center gap-2 font-medium text-navy">
                <Calendar className="h-4 w-4 text-gold" />
                Start Date
              </dt>
              <dd className="mt-1 text-charcoal/80 font-medium pl-6">{programme.startDate}</dd>
            </div>
            <div className="pt-3">
              <dt className="flex items-center gap-2 font-medium text-navy">
                <Calendar className="h-4 w-4 text-gold" />
                Application Deadline
              </dt>
              <dd className="mt-1 text-charcoal/80 font-medium pl-6">{programme.applicationDeadline}</dd>
            </div>
            <div className="pt-3">
              <dt className="flex items-center gap-2 font-medium text-navy">
                <Mail className="h-4 w-4 text-gold" />
                Admissions Enquiries
              </dt>
              <dd className="mt-1 text-charcoal/80 pl-6">
                <a href="mailto:info@aibt.ng" className="font-medium underline hover:text-navy">
                  info@aibt.ng
                </a>
              </dd>
            </div>
          </dl>
          <div className="mt-6">
            <Button
              href={primaryHref}
              className="w-full justify-center"
              disabled={priceComingSoon}
            >
              {priceComingSoon ? PRICE_COMING_SOON_LABEL : primaryLabel}
            </Button>
          </div>
        </aside>
      </div>
    </Container>
  );
}

