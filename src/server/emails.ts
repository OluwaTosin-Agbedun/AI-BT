import "server-only";
import { Resend } from "resend";
import { env } from "@/server/env";
import { formatNairaFromKobo } from "@/config/prices";

/**
 * Transactional email: the payment receipt and the course activation notice.
 *
 * Sending is behind the `Mailer` interface so fulfilment can be tested without
 * dispatching real mail, and so a mail outage is recorded against the order
 * rather than losing the enrolment.
 */
export interface Mailer {
  send(message: { to: string; subject: string; html: string }): Promise<void>;
}

/**
 * Escape values interpolated into email HTML.
 *
 * The customer's own name and the course titles end up inside markup. Without
 * escaping, a name containing a tag would inject arbitrary HTML into a mail sent
 * from AIBT's domain — a phishing vector carrying AIBT's own branding.
 */
function h(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const resendMailer: Mailer = {
  async send({ to, subject, html }) {
    // Resend is configured later, so this throws rather than guessing a sender.
    // Callers treat a mail failure as recorded-and-continue: a payment is never
    // rejected because email is not set up yet.
    if (!env.resendApiKey || !env.emailFrom) {
      throw new Error("Email is not configured (RESEND_API_KEY / EMAIL_FROM)");
    }
    const resend = new Resend(env.resendApiKey);
    const { error } = await resend.emails.send({
      from: env.emailFrom,
      to,
      subject,
      html,
    });
    if (error) {
      throw new Error(`Resend rejected the message: ${error.name}`);
    }
  },
};

const shell = (title: string, body: string) => `
  <div style="font-family:Arial,Helvetica,sans-serif;color:#2b2b2b;line-height:1.6;max-width:600px">
    <h2 style="color:#0b2545;font-family:Georgia,'Times New Roman',serif;margin:0 0 16px">${h(title)}</h2>
    ${body}
    <hr style="border:none;border-top:1px solid #e4e2dd;margin:24px 0" />
    <p style="font-size:12px;color:#666;margin:0">
      Athena Institute of Business &amp; Technology (AIBT)<br />
      This message was sent automatically; please do not reply to it.
    </p>
  </div>
`;

export interface ReceiptLine {
  title: string;
  amountKobo: number;
}

/**
 * Payment receipt.
 *
 * Amounts shown are the ones actually charged, taken from the order rows the
 * server wrote after verifying with Credo — never a price read from a page or
 * supplied by the browser.
 */
export function receiptEmail(input: {
  fullName: string;
  receiptNumber: string;
  paymentReference: string;
  lines: readonly ReceiptLine[];
  totalKobo: number;
  issuedAt: Date;
}): { subject: string; html: string } {
  const rows = input.lines
    .map(
      (line) => `
        <tr>
          <td style="padding:6px 0;border-bottom:1px solid #e4e2dd">${h(line.title)}</td>
          <td style="padding:6px 0;border-bottom:1px solid #e4e2dd;text-align:right;white-space:nowrap">
            ${h(formatNairaFromKobo(line.amountKobo))}
          </td>
        </tr>`
    )
    .join("");

  return {
    subject: `AIBT payment receipt ${input.receiptNumber}`,
    html: shell(
      "Payment received",
      `
      <p>Dear ${h(input.fullName)},</p>
      <p>Thank you — your payment has been received and confirmed.</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
        ${rows}
        <tr>
          <td style="padding:10px 0;font-weight:bold">Total paid</td>
          <td style="padding:10px 0;text-align:right;font-weight:bold;white-space:nowrap">
            ${h(formatNairaFromKobo(input.totalKobo))}
          </td>
        </tr>
      </table>
      <p style="font-size:14px">
        <strong>Receipt number:</strong> ${h(input.receiptNumber)}<br />
        <strong>Payment reference:</strong> ${h(input.paymentReference)}<br />
        <strong>Date:</strong> ${h(input.issuedAt.toISOString().slice(0, 10))}
      </p>
      <p>Keep this receipt for your records. Your course access is confirmed separately.</p>
      `
    ),
  };
}

/**
 * Course activation notice, sent once LearnWorlds access has been granted.
 *
 * Deliberately contains no password or one-time link: account setup happens on
 * LearnWorlds, so no credential travels through AIBT's mail.
 */
export function activationEmail(input: {
  fullName: string;
  courseTitles: readonly string[];
  /** Null when no portal is configured yet — the button is then omitted rather
   *  than pointing at a guessed address. */
  portalUrl: string | null;
  isNewLearner: boolean;
}): { subject: string; html: string } {
  const list = input.courseTitles
    .map((title) => `<li style="margin:4px 0">${h(title)}</li>`)
    .join("");

  const access = input.isNewLearner
    ? `<p>An account has been created for you on the AIBT learning portal using this
        email address. Choose "Forgot password" the first time you sign in to set
        your own password — for your security we never send one by email.</p>`
    : `<p>Your new course has been added to the account you already use on the AIBT
        learning portal, alongside your existing courses and certificates.</p>`;

  return {
    subject:
      input.courseTitles.length === 1
        ? `Your AIBT course is ready: ${input.courseTitles[0]}`
        : `Your ${input.courseTitles.length} AIBT courses are ready`,
    html: shell(
      "Your course access is active",
      `
      <p>Dear ${h(input.fullName)},</p>
      <p>Your enrolment is complete and the following is now available to you:</p>
      <ul style="font-size:14px">${list}</ul>
      ${access}
      ${
        input.portalUrl
          ? `<p style="margin:24px 0">
        <a href="${h(input.portalUrl)}"
           style="background:#0b2545;color:#ffffff;padding:12px 20px;text-decoration:none;font-weight:bold;display:inline-block">
          Open the learning portal
        </a>
      </p>`
          : ""
      }
      `
    ),
  };
}

/** Alert to staff when a payment succeeded but enrolment did not. */
export function enrolmentFailureAlert(input: {
  paymentReference: string;
  customerEmail: string;
  courseSlug: string;
  error: string;
}): { subject: string; html: string } {
  return {
    subject: `[AIBT] Paid but not enrolled — ${input.paymentReference}`,
    html: shell(
      "Enrolment needs attention",
      `
      <p>A payment was confirmed but the LearnWorlds enrolment did not complete.
         The customer has been charged and does not yet have access.</p>
      <p style="font-size:14px">
        <strong>Payment reference:</strong> ${h(input.paymentReference)}<br />
        <strong>Customer:</strong> ${h(input.customerEmail)}<br />
        <strong>Course:</strong> ${h(input.courseSlug)}<br />
        <strong>Error:</strong> ${h(input.error)}
      </p>
      <p>Retry it from the administrator page.</p>
      `
    ),
  };
}
