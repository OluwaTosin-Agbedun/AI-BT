import { redirect } from "next/navigation";
import { setupNeeded } from "@/server/auth";

export const dynamic = "force-dynamic";

/**
 * /admin — the entry point.
 *
 * Sends a first-time visitor into setup and everyone else to sign-in or the
 * dashboard. Middleware already redirects an unauthenticated request to
 * /admin/login, so reaching this with a session means going straight to work.
 */
export default async function AdminIndexPage() {
  try {
    if (await setupNeeded()) redirect("/admin/setup");
  } catch {
    redirect("/admin/login");
  }
  redirect("/admin/payments");
}
