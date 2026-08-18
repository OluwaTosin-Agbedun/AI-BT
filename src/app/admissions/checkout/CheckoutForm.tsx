"use client";

import { useActionState } from "react";
import { beginCheckout, type CheckoutFormState } from "./actions";

/**
 * Checkout form.
 *
 * The only client component in the payment flow, and it holds nothing sensitive:
 * it collects a name, email and phone, and posts to a server action. No amount is
 * submitted — the server prices the basket from the course slugs, so editing this
 * form cannot change what is charged. Card details are never entered here; they
 * are entered on Credo's hosted checkout after the redirect.
 */
export default function CheckoutForm({ courseSlugs }: { courseSlugs: string[] }) {
  const [state, formAction, pending] = useActionState<CheckoutFormState, FormData>(
    beginCheckout,
    { error: null }
  );

  return (
    <form action={formAction} className="border border-hairline bg-white p-6">
      <h2 className="font-serif text-lg font-semibold text-navy">Your details</h2>

      {/* Slugs only. The server looks each one up and prices it. */}
      {courseSlugs.map((slug) => (
        <input key={slug} type="hidden" name="courseSlug" value={slug} />
      ))}

      <div className="mt-4 space-y-4 text-sm">
        <div>
          <label htmlFor="fullName" className="text-xs font-medium uppercase text-navy">
            Full name *
          </label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            required
            maxLength={120}
            autoComplete="name"
            className="mt-1 w-full border border-hairline px-3 py-2 text-sm text-charcoal focus:border-navy focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="email" className="text-xs font-medium uppercase text-navy">
              Email address *
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              maxLength={200}
              autoComplete="email"
              className="mt-1 w-full border border-hairline px-3 py-2 text-sm text-charcoal focus:border-navy focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-charcoal/60">
              Your receipt and course access are issued to this address.
            </p>
          </div>
          <div>
            <label htmlFor="phone" className="text-xs font-medium uppercase text-navy">
              Phone / WhatsApp
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              maxLength={40}
              autoComplete="tel"
              className="mt-1 w-full border border-hairline px-3 py-2 text-sm text-charcoal focus:border-navy focus:outline-none"
            />
          </div>
        </div>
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
        {pending ? "Starting secure payment…" : "Continue to secure payment"}
      </button>
    </form>
  );
}
