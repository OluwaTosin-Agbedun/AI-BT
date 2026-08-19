import { redirect } from "next/navigation";
import { setupNeeded } from "@/server/auth";
import { completeSetup } from "../../actions";
import AuthCard from "../AuthCard";

export const metadata = {
  title: "Set up administration — AIBT",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * First-run setup, available exactly once.
 *
 * The page itself refuses to render once an administrator exists, and the action
 * behind it re-checks inside a transaction. So the window is closed by the
 * existence of the account rather than by a flag someone could flip back.
 */
export default async function AdminSetupPage() {
  let open: boolean;
  try {
    open = await setupNeeded();
  } catch {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="font-serif text-xl font-semibold text-navy">
          Database not ready
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-charcoal/80">
          Set <code>DATABASE_URL</code> and run <code>node scripts/migrate.mjs</code>,
          then reload this page to create the administrator account.
        </p>
      </main>
    );
  }

  // Already set up: there is nothing here any more.
  if (!open) redirect("/admin/login");

  return (
    <AuthCard
      heading="Set up administration"
      intro="Create the administrator account for aibt.ng. This page is available only once — after this it closes permanently and becomes the sign-in page."
      submitLabel="Create administrator account"
      action={completeSetup}
      showNameField
      showConfirmField
      footer={
        <p>
          Keep these details safe. There is no password-reset email yet, so recovery
          means clearing the account row in the database.
        </p>
      }
    />
  );
}
