import Link from "next/link";
import Image from "next/image";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";
import { ShieldCheck, GraduationCap } from "lucide-react";
import { pageImages } from "@/data/images";

export const metadata = {
  title: "About AIBT",
};

export default function AboutPage() {
  return (
    <>
      <section className="relative border-b border-hairline bg-navy text-white overflow-hidden">
        <Container className="py-16 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">
                Who We Are
              </h1>
              <p className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-white/90">
                Athena Institute of Business &amp; Technology (AIBT) is the professional education, executive training and institutional learning platform of the Athena ecosystem.
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-hairline/30 shadow-2xl">
                <Image
                  src={pageImages.about.src}
                  alt={pageImages.about.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                  priority
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section id="who-we-are" className="py-16 bg-white">
        <Container>
          <div className="max-w-3xl space-y-5 text-base leading-relaxed text-charcoal/90">
            <p>
              Athena Institute of Business &amp; Technology (AIBT) is the
              professional education, executive training and institutional
              learning platform of the Athena ecosystem. AIBT delivers
              certificate courses, executive education, public-sector
              training and customised programmes for professionals, public
              institutions, corporate organisations and emerging leaders.
            </p>
            <p>
              Through MITA Academy, AIBT supports structured training and
              capacity-building programmes linked to Mekaria Institute of
              Technology and Administration&rsquo;s education infrastructure.
            </p>
            <p>
              AIBT is governed as an institution, not run as an extension of
              any one individual. Programme design, quality assurance and
              certification integrity sit with dedicated governance
              structures — including a Steering Committee and an Academic
              and Certification Quality Committee — so that the credential
              behind every certificate stands independent of any single
              person.
            </p>
          </div>
        </Container>
      </section>

      <section id="athena-ecosystem" className="border-t border-hairline bg-offwhite py-16">
        <Container>
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-5 text-base leading-relaxed text-charcoal/90">
              <span className="text-xs font-semibold uppercase tracking-wider text-gold">
                Systemic Architecture
              </span>
              <h2 className="font-serif text-3xl font-semibold text-navy">
                The Athena Ecosystem
              </h2>
              <p>
                AIBT sits within the Athena ecosystem, connecting Athena&rsquo;s
                policy and leadership work to a practical, commercial training
                platform. AIBT is the front door for professionals,
                institutions and organisations who want to learn and build
                capability — while Mekaria Institute of Technology and
                Administration (MITA), an NBTE-accredited monotechnic, supplies
                the accreditation and certification infrastructure behind
                programmes that require it.
              </p>
              <p>
                This means AIBT can move quickly to design, market and deliver
                relevant, practical training, while the credentials it issues
                — where linked to MITA — carry the integrity of a regulated
                awarding institution.
              </p>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl border border-hairline bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="rounded bg-navy p-2 text-accent-soft">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-navy">MITA Monotechnic</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-charcoal/80">
                  NBTE-accredited institution supplying official certification and academic quality assurance.
                </p>
              </div>

              <div className="rounded-xl border border-hairline bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="rounded bg-navy p-2 text-accent-soft">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-navy">Independent Governance</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-charcoal/80">
                  Academic &amp; Certification Quality Committee verifying course standards and assessment integrity.
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-hairline py-16 bg-white">
        <Container>
          <div className="max-w-3xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-gold">
              Credential Clarity
            </span>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-navy">
              Accreditation &amp; Certificates
            </h2>
            <p className="mt-4 text-base leading-relaxed text-charcoal/90">
              AIBT is explicit about which certificates are awarded by AIBT,
              which are awarded through MITA, and what that means for each
              programme.
            </p>
            <div className="mt-6">
              <Button href="/about/accreditation" variant="secondary">
                Read Accreditation &amp; Certificates Policy
              </Button>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-hairline bg-navy py-16 text-white">
        <Container>
          <div className="flex flex-wrap items-center justify-between gap-6">
            <p className="max-w-xl font-serif text-2xl font-semibold">
              Explore programmes across certificate courses, MITA Academy and
              executive education.
            </p>
            <div className="flex flex-wrap gap-4">
              <Button href="/programmes/certificate-courses" variant="secondary">
                View Courses
              </Button>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center rounded-full border border-white px-6 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

