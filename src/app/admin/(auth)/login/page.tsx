import { redirect } from "next/navigation";
import { setupNeeded } from "@/server/auth";
import { submitSignIn } from "../../actions";
import AuthCard from "../AuthCard";

export const metadata = {
  title: "Sign in — AIBT administration",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  // If no administrator exists yet, sign-in is meaningless — send them to setup.
  //
  // The database call and the redirect are deliberately separated. redirect()
  // signals by throwing, so calling it inside a try block means the catch
  // swallows the navigation: the page then renders sign-in to someone who has no
  // account to sign in with. Decide first, navigate afterwards.
  let needsSetup = false;
  let databaseDown = false;
  try {
    needsSetup = await setupNeeded();
  } catch {
    databaseDown = true;
  }

  if (databaseDown) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="font-serif text-xl font-semibold text-navy">
          Database not ready
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-charcoal/80">
          The database is not reachable, so sign-in is unavailable. Set{" "}
          <code>DATABASE_URL</code> and run <code>node scripts/migrate.mjs</code>.
        </p>
      </main>
    );
  }

  // Outside any try block, so the navigation is not swallowed.
  if (needsSetup) redirect("/admin/setup");

  return (
    <AuthCard
      heading="AIBT administration"
      intro="Sign in to manage payments, enrolments and Insights documents."
      submitLabel="Sign in"
      action={submitSignIn}
    />
  );
}
