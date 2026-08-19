"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  createFirstAdmin,
  sessionCookieOptions,
  setupNeeded,
  signIn,
  signOutCurrent,
  startSession,
} from "@/server/auth";

export interface AuthFormState {
  error: string | null;
}

/**
 * Complete first-run setup.
 *
 * Refuses once an administrator exists — checked here and again inside the
 * transaction that creates the row, with the unique email index as the final
 * authority. So the setup page cannot be used twice, cannot be reopened by
 * visiting the URL, and cannot be won twice by two simultaneous submissions.
 */
export async function completeSetup(
  _previous: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  let redirectTo: string;

  try {
    if (!(await setupNeeded())) {
      return { error: "Setup has already been completed. Sign in instead." };
    }

    const password = String(formData.get("password") ?? "");
    const confirm = String(formData.get("confirmPassword") ?? "");
    if (password !== confirm) {
      return { error: "The two passwords do not match." };
    }

    const result = await createFirstAdmin({
      email: String(formData.get("email") ?? ""),
      fullName: String(formData.get("fullName") ?? ""),
      password,
    });

    if (!result.ok) {
      return { error: result.error };
    }

    // Sign the new administrator straight in, so setup does not end by asking for
    // the password that was just chosen.
    const token = await startSession(result.user.id);
    (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
    redirectTo = "/admin/payments";
  } catch (error) {
    console.error("[AIBT] admin setup failed", error);
    return {
      error:
        "Could not complete setup. Confirm the database is configured and migrated, then try again.",
    };
  }

  redirect(redirectTo);
}

export async function submitSignIn(
  _previous: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  let redirectTo: string;

  try {
    const result = await signIn(
      String(formData.get("email") ?? ""),
      String(formData.get("password") ?? "")
    );

    if (!result.ok) {
      return { error: result.error };
    }

    (await cookies()).set(SESSION_COOKIE, result.token, sessionCookieOptions());
    redirectTo = "/admin/payments";
  } catch (error) {
    console.error("[AIBT] admin sign-in failed", error);
    return { error: "Could not sign in. Please try again." };
  }

  redirect(redirectTo);
}

export async function signOut(): Promise<void> {
  // Revokes the session in the database as well as clearing the cookie, so a copy
  // of the cookie taken earlier is dead rather than merely discarded.
  await signOutCurrent();
  redirect("/admin/login");
}
