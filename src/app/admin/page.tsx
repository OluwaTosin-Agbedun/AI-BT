import { redirect } from "next/navigation";
import { setupNeeded } from "@/server/auth";

export const dynamic = "force-dynamic";

/**
 * /admin — the entry point.
 *
 * Sends a first-time visitor into setup, and everyone else to sign-in or the
 * dashboard.
 *
 * The database call and the redirect are kept apart on purpose. redirect() signals
 * by throwing, so calling it inside a try block means the catch swallows the
 * navigation — which is exactly what sent first-time visitors to the sign-in page
 * instead of setup. Decide first, then navigate outside the try.
 */
export default async function AdminIndexPage() {
  let needsSetup: boolean | null = null;

  try {
    needsSetup = await setupNeeded();
  } catch {
    // Database unreachable: let the sign-in page explain why.
    needsSetup = null;
  }

  if (needsSetup === null) redirect("/admin/login");
  redirect(needsSetup ? "/admin/setup" : "/admin/payments");
}
