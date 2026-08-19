import { NextResponse } from "next/server";
import { Resend } from "resend";

// No invented addresses. These previously defaulted to made-up mailboxes on the
// wrong domain (aibt.edu.ng rather than aibt.ng), which would have sent proposal
// enquiries to an address nobody reads. Unset now means the request is reported as
// unconfigured rather than silently lost.
const trainingManagerEmail = process.env.TRAINING_MANAGER_EMAIL?.trim() || null;
const fromEmail = process.env.EMAIL_FROM?.trim() || null;

export async function POST(request: Request) {
  const body = (await request.json()) as Record<string, string>;

  const userEmail = body.email?.trim();
  const contactPerson = body.contactPerson?.trim();
  const organisation = body.organisation?.trim() || "Not provided";
  const phone = body.phone?.trim() || "Not provided";
  const sector = body.sector?.trim() || "Not provided";
  const participants = body.participants?.trim() || "Not provided";
  const programmeArea = body.programmeArea?.trim() || "Not provided";
  const location = body.location?.trim() || "Not provided";
  const mode = body.mode?.trim() || "Not provided";
  const expectedDate = body.expectedDate?.trim() || "Not provided";

  if (!userEmail) {
    return NextResponse.json(
      { error: "Email is required." }, 
      { status: 400 }
    );
  }

  const customerHtml = `
    <p>Dear ${contactPerson || "Customer"},</p>
    <p>Thank you for requesting a training proposal from AIBT. We have received your request and our team will contact you shortly with a tailored proposal.</p>
    <p><strong>Request details</strong></p>
    <ul>
      <li><strong>Organisation:</strong> ${organisation}</li>
      <li><strong>Sector:</strong> ${sector}</li>
      <li><strong>Participants:</strong> ${participants}</li>
      <li><strong>Preferred Programme Area:</strong> ${programmeArea}</li>
      <li><strong>Location:</strong> ${location}</li>
      <li><strong>Mode:</strong> ${mode}</li>
      <li><strong>Expected Date:</strong> ${expectedDate}</li>
      <li><strong>Contact Person:</strong> ${contactPerson}</li>
      <li><strong>Phone / WhatsApp:</strong> ${phone}</li>
    </ul>
    <p>We appreciate your interest in working with AIBT.</p>
    <p>Best regards,<br/>AIBT Institutional Training Team</p>
  `;

  const managerHtml = `
    <p>A new proposal request has been submitted.</p>
    <p><strong>Contact details</strong></p>
    <ul>
      <li><strong>Organisation:</strong> ${organisation}</li>
      <li><strong>Sector:</strong> ${sector}</li>
      <li><strong>Participants:</strong> ${participants}</li>
      <li><strong>Preferred Programme Area:</strong> ${programmeArea}</li>
      <li><strong>Location:</strong> ${location}</li>
      <li><strong>Mode:</strong> ${mode}</li>
      <li><strong>Expected Date:</strong> ${expectedDate}</li>
      <li><strong>Contact Person:</strong> ${contactPerson}</li>
      <li><strong>Email:</strong> ${userEmail}</li>
      <li><strong>Phone / WhatsApp:</strong> ${phone}</li>
    </ul>
  `;

  try {
    const resendApiKey = process.env.RESEND_API_KEY?.trim() || null;

    // Previously this reported success and logged the enquiry to the console, which
    // meant a real prospect was told "received" while their details went nowhere —
    // and their name, email and phone were written into server logs. Neither is
    // acceptable: report the failure honestly, and keep personal data out of logs.
    if (!resendApiKey || !fromEmail || !trainingManagerEmail) {
      console.error(
        "[AIBT] Proposal request could not be sent: email is not configured " +
          "(RESEND_API_KEY / EMAIL_FROM / TRAINING_MANAGER_EMAIL)."
      );
      return NextResponse.json(
        {
          error:
            "We could not submit your request right now. Please email info@aibt.ng and we will respond directly.",
        },
        { status: 503 }
      );
    }

    const resend = new Resend(resendApiKey);

    await Promise.all([
      resend.emails.send({
        from: fromEmail,
        to: userEmail,
        subject: "AIBT Proposal Request Received",
        html: customerHtml,
      }),
      resend.emails.send({
        from: fromEmail,
        to: trainingManagerEmail,
        subject: "New Training Proposal Request Submitted",
        html: managerHtml,
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Request proposal email error", error);
    return NextResponse.json(
      { error: "Unable to send proposal request emails." }, 
      { status: 500 }
    );
  }
}
