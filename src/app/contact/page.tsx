import Container from "@/components/ui/Container";
import DynamicForm from "@/components/forms/DynamicForm";
import type { FieldConfig } from "@/components/forms/DynamicForm";
import { MapPin, Mail, Clock, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Contact — AIBT",
};

const enquiryFields: FieldConfig[] = [
  { type: "text", name: "name", label: "Full Name", required: true, placeholder: "e.g. Dr. Amina Bello" },
  { type: "email", name: "email", label: "Email Address", required: true, placeholder: "you@example.com" },
  { type: "tel", name: "phone", label: "Phone / WhatsApp", required: false, placeholder: "+234 800 000 0000" },
  { type: "textarea", name: "message", label: "Your Enquiry or Request", required: true, placeholder: "How can our admissions and institutional training team assist you?" },
];

export default function ContactPage() {
  return (
    <>
      <section className="relative border-b border-hairline bg-navy text-white py-16 lg:py-20">
        <Container>
          <h1 className="mt-3 font-serif text-3xl font-semibold sm:text-4xl lg:text-5xl">
            Get in Touch
          </h1>
          <p className="mt-4 max-w-2xl text-base sm:text-lg text-white/90">
            Have questions about our certificate courses, MITA Academy public sector cohorts, or executive education? Speak with our admissions and institutional teams.
          </p>
        </Container>
      </section>

      <section className="py-16 bg-white">
        <Container>
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-8">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-gold">
                  Official Desk
                </span>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-navy">
                  Contact Details
                </h2>
              </div>

              <div className="space-y-6 text-sm text-charcoal/90">
                <div className="flex items-start gap-4 rounded-xl border border-hairline bg-offwhite/50 p-4 shadow-sm">
                  <div className="rounded-lg bg-navy/10 p-2.5 text-navy shrink-0">
                    <MapPin className="h-5 w-5 text-gold" />
                  </div>
                  <div>
                    <dt className="font-semibold text-navy">Institutional Headquarters</dt>
                    <dd className="mt-1 leading-relaxed text-charcoal/80">
                      Athena Institute of Business &amp; Technology (AIBT)<br />
                      Abuja, Federal Capital Territory, Nigeria
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-4 rounded-xl border border-hairline bg-offwhite/50 p-4 shadow-sm">
                  <div className="rounded-lg bg-navy/10 p-2.5 text-navy shrink-0">
                    <Mail className="h-5 w-5 text-gold" />
                  </div>
                  <div>
                    <dt className="font-semibold text-navy">Email Channels</dt>
                    <dd className="mt-1 space-y-1 text-charcoal/80">
                      <p>
                        General &amp; Admission Enquiries:{" "}
                        <a href="mailto:info@aibt.ng" className="font-medium text-wine underline hover:text-navy">
                          info@aibt.ng
                        </a>
                      </p>
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-4 rounded-xl border border-hairline bg-offwhite/50 p-4 shadow-sm">
                  <div className="rounded-lg bg-navy/10 p-2.5 text-navy shrink-0">
                    <Clock className="h-5 w-5 text-gold" />
                  </div>
                  <div>
                    <dt className="font-semibold text-navy">Admissions Desk Hours</dt>
                    <dd className="mt-1 leading-relaxed text-charcoal/80">
                      Monday &ndash; Friday: 8:00 AM &ndash; 5:00 PM (WAT)<br />
                      Online enquiries responded to within 24 hours.
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-4 rounded-xl border border-hairline bg-offwhite/50 p-4 shadow-sm">
                  <div className="rounded-lg bg-navy/10 p-2.5 text-navy shrink-0">
                    <ShieldCheck className="h-5 w-5 text-gold" />
                  </div>
                  <div>
                    <dt className="font-semibold text-navy">Certificate Verification</dt>
                    <dd className="mt-1 text-charcoal/80">
                      To verify an issued certificate, please use our online{" "}
                      <a href="/admissions/certificate-verification" className="font-semibold text-wine underline hover:text-navy">
                        Certificate Verification Tool
                      </a>.
                    </dd>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-xl border border-hairline bg-white p-8 shadow-sm">
                <span className="text-xs font-semibold uppercase tracking-wider text-gold">
                  Send an Enquiry
                </span>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-navy">
                  Speak to Admissions &amp; Support
                </h2>
                <div className="mt-6">
                  <DynamicForm
                    fields={enquiryFields}
                    submitLabel="Send Message"
                    successMessage="Your message has been received. Our admissions team will respond as soon as possible."
                  />
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

