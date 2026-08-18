"use server";

import { redirect } from "next/navigation";
import { credoGateway } from "@/server/credo";
import { postgresStore } from "@/server/store";
import {
  CheckoutError,
  parseCheckoutInput,
  startCheckout,
} from "@/server/checkout";

/**
 * Server action behind the checkout form.
 *
 * Runs only on the server, so the Credo secret and the pricing logic never reach
 * the browser. The form supplies who is buying and which slugs; the amount is
 * computed here from the catalogue, never accepted from the request.
 */
export interface CheckoutFormState {
  error: string | null;
}

export async function beginCheckout(
  _previous: CheckoutFormState,
  formData: FormData
): Promise<CheckoutFormState> {
  let authorizationUrl: string;

  try {
    const input = parseCheckoutInput({
      fullName: formData.get("fullName"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      // Repeated form fields, so a basket of several courses arrives as a list.
      courseSlugs: formData.getAll("courseSlug"),
    });

    const started = await startCheckout(
      { store: postgresStore, gateway: credoGateway },
      input
    );
    authorizationUrl = started.authorizationUrl;
  } catch (error) {
    if (error instanceof CheckoutError) {
      // These messages are safe to show: they describe the request, not internals.
      return { error: error.message };
    }
    // Anything else is logged server-side and reported generically, so an
    // internal failure cannot leak configuration or stack detail to a visitor.
    console.error("[AIBT] checkout failed", error);
    return {
      error:
        "We could not start the payment. Please try again, or contact admissions if it persists.",
    };
  }

  // Outside the try: redirect() signals by throwing, so catching it here would
  // swallow the navigation.
  redirect(authorizationUrl);
}
