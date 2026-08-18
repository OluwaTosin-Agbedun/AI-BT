import { NextResponse, type NextRequest } from "next/server";

/**
 * Gate for /admin.
 *
 * The administrator pages list customer emails, payment references and failure
 * details, so they must never be publicly reachable. This runs before the page
 * does, which means an unauthenticated request is refused before any database
 * query happens.
 *
 * HTTP Basic over HTTPS, checked against ADMIN_PASSWORD. Deliberately modest: no
 * session store, no new dependency, and rotating access is a change of one
 * environment variable. If staff beyond one or two people need it, replace this
 * with real accounts rather than sharing the password more widely.
 */
export const config = {
  matcher: ["/admin/:path*"],
};

/**
 * Constant-time string comparison.
 *
 * Middleware runs on the edge runtime, where node:crypto's timingSafeEqual is not
 * available, so this is written by hand. Every byte is always examined and the
 * result accumulated with OR, so the time taken does not reveal how much of the
 * password was correct — which a plain `===` would, one character at a time.
 */
function constantTimeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);

  // Comparing lengths first is unavoidable and not a meaningful leak; what
  // matters is that equal-length candidates take the same time.
  if (left.length !== right.length) return false;

  let diff = 0;
  for (let i = 0; i < left.length; i++) {
    diff |= left[i] ^ right[i];
  }
  return diff === 0;
}

function unauthorised(): NextResponse {
  return new NextResponse("Authentication required", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="AIBT administration", charset="UTF-8"',
      // Never let an admin response be cached by a proxy or the browser.
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

export function middleware(request: NextRequest) {
  const expected = process.env.ADMIN_PASSWORD?.trim();

  // Fail closed. With no password configured the admin area is unreachable rather
  // than open — the dangerous default would be the other way round.
  if (!expected || expected.length < 12) {
    return new NextResponse(
      "Administration is not configured. Set a strong ADMIN_PASSWORD (12+ characters).",
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const header = request.headers.get("authorization");
  if (!header?.startsWith("Basic ")) {
    return unauthorised();
  }

  let decoded: string;
  try {
    decoded = atob(header.slice(6).trim());
  } catch {
    return unauthorised();
  }

  // "user:password" — the username is not checked, only the shared secret.
  const separator = decoded.indexOf(":");
  const supplied = separator === -1 ? "" : decoded.slice(separator + 1);

  if (!constantTimeEqual(supplied, expected)) {
    return unauthorised();
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", "no-store, max-age=0");
  // Admin pages have no reason to be framed or indexed.
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
