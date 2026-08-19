"use client";

import { useActionState } from "react";
import type { AuthFormState } from "../actions";

/**
 * Shared shell for the setup and sign-in forms.
 *
 * The only client code in the admin auth flow. It holds no secret: it collects
 * fields and posts them to a server action, where hashing and session issuing
 * happen. Passwords are never placed in a URL, and the form posts rather than
 * navigating, so nothing ends up in browser history or a server access log.
 */
export default function AuthCard({
  heading,
  intro,
  submitLabel,
  action,
  showNameField = false,
  showConfirmField = false,
  footer,
}: {
  heading: string;
  intro: string;
  submitLabel: string;
  action: (previous: AuthFormState, formData: FormData) => Promise<AuthFormState>;
  showNameField?: boolean;
  showConfirmField?: boolean;
  footer?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(action, {
    error: null,
  });

  const field =
    "mt-1 w-full border border-hairline px-3 py-2 text-sm text-charcoal focus:border-navy focus:outline-none";
  const label = "text-xs font-medium uppercase text-navy";

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-6 py-16">
      <div className="w-full">
        <h1 className="font-serif text-2xl font-semibold text-navy">{heading}</h1>
        <p className="mt-2 text-sm leading-relaxed text-charcoal/80">{intro}</p>

        <form action={formAction} className="mt-6 border border-hairline bg-white p-6">
          <div className="space-y-4">
            {showNameField && (
              <div>
                <label htmlFor="fullName" className={label}>
                  Your name
                </label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  required
                  maxLength={120}
                  autoComplete="name"
                  className={field}
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className={label}>
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                maxLength={200}
                autoComplete="username"
                className={field}
              />
            </div>

            <div>
              <label htmlFor="password" className={label}>
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={12}
                maxLength={200}
                autoComplete={showConfirmField ? "new-password" : "current-password"}
                className={field}
              />
              {showConfirmField && (
                <p className="mt-1 text-[11px] text-charcoal/60">
                  At least 12 characters. Use a passphrase you do not use elsewhere.
                </p>
              )}
            </div>

            {showConfirmField && (
              <div>
                <label htmlFor="confirmPassword" className={label}>
                  Confirm password
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  required
                  minLength={12}
                  maxLength={200}
                  autoComplete="new-password"
                  className={field}
                />
              </div>
            )}
          </div>

          {state.error && (
            <p
              role="alert"
              className="mt-4 border border-wine/30 bg-wine/5 px-3 py-2 text-sm text-wine"
            >
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="mt-6 w-full rounded bg-navy px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {pending ? "Working…" : submitLabel}
          </button>
        </form>

        {footer && <div className="mt-4 text-xs text-charcoal/70">{footer}</div>}
      </div>
    </main>
  );
}
