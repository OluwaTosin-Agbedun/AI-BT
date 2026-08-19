import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge gate for /admin.
 *
 * This is a cheap filter, not the authority. It only checks whether a session
 * cookie is present, because middleware runs at the edge where the database is not
 * reachable — a cookie's validity, expiry and revocation can only be judged
 * server-side. The real check is `currentAdmin()` in the /admin layout, which runs
 * on every admin request and matches the token against the database.
 *
 * Having both is deliberate: this turns away anonymous traffic before it can reach
 * a page or run a query, and the layout is what actually decides.
 */
const SESSION_COOKIE = "aibt_admin_session";

// Reachable without a session: first-run setup, and sign-in itself.
const PUBLIC_ADMIN_PATHS = ["/admin/setup", "/admin/login"];

export const config = {
  matcher: ["/admin/:path*"],
};

function noStore(response: NextResponse): NextResponse {
  // Admin responses must never be retained by a browser or a shared proxy.
  response.headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_ADMIN_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return noStore(NextResponse.next());
  }

  if (!request.cookies.get(SESSION_COOKIE)?.value) {
    // Send them to sign-in. /admin/login decides whether to redirect onward to
    // setup, since only the server can see whether an administrator exists yet.
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return noStore(NextResponse.redirect(url));
  }

  return noStore(NextResponse.next());
}
