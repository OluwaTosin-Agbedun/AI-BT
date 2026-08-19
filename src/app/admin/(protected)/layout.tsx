import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAdmin, setupNeeded } from "@/server/auth";
import { signOut } from "../actions";

export const metadata = {
  title: "AIBT administration",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * Shell for every protected administration page, and the authoritative access
 * check.
 *
 * Middleware turns away requests with no session cookie, but this is what decides:
 * only here can the token be matched against the database, so an expired, revoked
 * or forged cookie is rejected. Because a layout wraps every page beneath it, a new
 * admin page added inside this group is protected automatically — it cannot be
 * forgotten.
 *
 * Setup and sign-in live in the sibling (auth) group, so they render without this
 * layout and there is no redirect loop. Route groups do not appear in the URL:
 * these are still /admin/payments, /admin/insights, /admin/setup, /admin/login.
 */
export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let admin = null;
  try {
    admin = await currentAdmin();
  } catch {
    // With no reachable database nobody can be authenticated, so the area stays
    // shut rather than falling open.
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="font-serif text-xl font-semibold text-navy">
          Administration unavailable
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-charcoal/80">
          The database is not reachable, so no one can be signed in. Set{" "}
          <code>DATABASE_URL</code>, run <code>node scripts/migrate.mjs</code>, then
          reload this page.
        </p>
      </main>
    );
  }

  if (!admin) {
    // Whether this means "create the first account" or "sign in" depends on state
    // only the server can see.
    redirect((await setupNeeded()) ? "/admin/setup" : "/admin/login");
  }

  return (
    <div className="min-h-screen bg-offwhite/40">
      <header className="border-b border-hairline bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex flex-wrap items-center gap-6">
            <span className="font-serif text-base font-semibold text-navy">
              AIBT administration
            </span>
            <nav className="flex items-center gap-1 text-sm">
              <Link
                href="/admin/payments"
                className="rounded px-3 py-1.5 font-medium text-navy hover:bg-navy/5"
              >
                Payments &amp; enrolments
              </Link>
              <Link
                href="/admin/courses"
                className="rounded px-3 py-1.5 font-medium text-navy hover:bg-navy/5"
              >
                Courses &amp; LearnWorlds
              </Link>
              <Link
                href="/admin/insights"
                className="rounded px-3 py-1.5 font-medium text-navy hover:bg-navy/5"
              >
                Insights documents
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3 text-xs text-charcoal/70">
            <span className="hidden sm:inline">{admin.email}</span>
            <form action={signOut}>
              <button
                type="submit"
                className="rounded border border-navy px-3 py-1.5 font-semibold text-navy hover:bg-navy/5"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      {children}
    </div>
  );
}
