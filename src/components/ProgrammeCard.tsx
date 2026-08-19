import Link from "next/link";
import Image from "next/image";
import type { Programme } from "@/data/programmes";
import { programmeImage } from "@/data/images";
import { PRICE_COMING_SOON_LABEL } from "@/config/payments";
import { formatNairaFromKobo } from "@/config/prices";
import type { CoursePricing } from "@/types/pricing";

// Shared by the live CTA and its disabled counterpart so the two keep identical
// size, position and appearance. Only the hover feedback differs, since the
// disabled control cannot be clicked.
const CTA_BASE =
  "rounded bg-navy px-4 py-2 text-xs font-semibold text-white transition-colors";

const trackBasePath: Record<Programme["track"], string> = {
  certificate: "/programmes/certificate-courses",
  mita: "/programmes/mita-academy",
  executive: "/programmes/executive-education",
  corporate: "/programmes/corporate-government-training",
  emerging: "/programmes/certificate-courses",
};

export default function ProgrammeCard({
  programme,
  onTagClick,
  pricing,
}: {
  programme: Programme;
  onTagClick?: (tag: string) => void;
  /**
   * Price for this course, resolved server-side from the catalogue. Absent means
   * not purchasable, which is the default for every course until an administrator
   * sets both a price and a LearnWorlds id.
   */
  pricing?: CoursePricing;
}) {
  const isInstitutional = programme.track === "corporate";

  // Purchasable only if the catalogue says so. The card never decides this itself,
  // and never displays a price that did not come from the catalogue.
  const canBuy = !isInstitutional && pricing?.purchasable === true && pricing.priceKobo !== null;

  const primaryHref = isInstitutional
    ? "/programmes/corporate-government-training#request-proposal"
    : `/admissions/checkout?course=${programme.slug}`;

  const primaryLabel = isInstitutional ? "Request Quote" : "Enrol & Pay";

  // Institutional cards lead to a proposal request rather than checkout, so
  // they are unaffected by the payment switch.
  const priceComingSoon = !isInstitutional && !canBuy;

  const detailHref =
    programme.track === "corporate"
      ? "/programmes/corporate-government-training"
      : `${trackBasePath[programme.track]}/${programme.slug}`;

  const image = programmeImage(programme);

  return (
    <div className="group flex h-full flex-col justify-between overflow-hidden border border-hairline bg-white rounded-xl shadow-xs transition-all hover:border-gold/50 hover:shadow-md">
      {/* 16:9 thumbnail, keyed to the course family, sitting flush at the top of
          the card. The image is decorative next to the title, so it is not a
          link of its own — "View Details" below remains the single target. */}
      <Link
        href={detailHref}
        /* shrink-0 is required: as a flex item next to the h-full body below,
           the thumbnail would otherwise be compressed past its aspect ratio. */
        className="relative block aspect-[16/9] w-full shrink-0 overflow-hidden bg-offwhite"
      >
        <Image
          src={image.src}
          alt={image.alt}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          referrerPolicy="no-referrer"
        />
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">
            {programme.duration} · {programme.mode}
          </p>
        </div>

        <h3 className="mt-2 font-serif text-lg font-semibold text-navy leading-snug">
          {programme.title}
        </h3>

        {programme.filterTags && programme.filterTags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {programme.filterTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onTagClick?.(tag)}
                className="inline-flex items-center rounded-md bg-navy/5 px-2 py-0.5 text-[10px] font-semibold text-navy/80 hover:bg-navy/15 hover:text-navy transition-colors cursor-pointer"
              >
                {tag}
              </button>
            ))}
          </div>
        )}

        <p className="mt-2.5 text-sm leading-relaxed text-charcoal/80">
          {programme.audience}
        </p>
      </div>

      {/* The fee line that sat here is gone: it duplicated the CTA beneath it —
          "Price Coming Soon" already states the position for payable courses,
          and institutional cards repeated "Request Quote" twice over. */}
      <div className="mt-4 border-t border-hairline/60 pt-3.5">
        {/* The price appears only once the catalogue has one. Until then the card
            says nothing about cost rather than implying a figure. */}
        {canBuy && pricing?.priceKobo !== null && pricing?.priceKobo !== undefined && (
          <p className="mb-3 font-serif text-lg font-semibold text-navy">
            {formatNairaFromKobo(pricing.priceKobo)}
          </p>
        )}
        <div className="flex flex-wrap gap-2 sm:gap-3">
          {priceComingSoon ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className={`${CTA_BASE} cursor-not-allowed`}
            >
              {PRICE_COMING_SOON_LABEL}
            </button>
          ) : (
            <Link href={primaryHref} className={`${CTA_BASE} hover:bg-navy/90`}>
              {primaryLabel}
            </Link>
          )}
          <Link
            href={detailHref}
            className="rounded border border-navy px-4 py-2 text-xs font-semibold text-navy hover:bg-navy/5 transition-colors"
          >
            View Details
          </Link>
        </div>
      </div>
      </div>
    </div>
  );
}

