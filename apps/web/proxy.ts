import { NextResponse, type NextRequest } from "next/server";

import { getApiBaseUrl } from "@/lib/api-url";
import type { AuthenticatedUser } from "@/lib/auth-client";

type AuthLookup =
  | { kind: "authenticated"; user: AuthenticatedUser; setCookies: string[] }
  | { kind: "anonymous"; setCookies: string[] }
  | { kind: "unavailable" };

const protectedRoots = [
  "/admin",
  "/assessments",
  "/assignments",
  "/dashboard",
  "/health",
  "/instructor",
  "/learn",
  "/my-courses",
  "/notifications",
  "/payments",
  "/profile",
  "/results",
];

function matchesRoot(pathname: string, root: string): boolean {
  return pathname === root || pathname.startsWith(`${root}/`);
}

function isProtectedPath(pathname: string): boolean {
  return protectedRoots.some((root) => matchesRoot(pathname, root));
}

function isGuestOnlyPath(pathname: string): boolean {
  return ["/signin", "/signup", "/login", "/register"].includes(pathname);
}

async function lookupUser(request: NextRequest): Promise<AuthLookup> {
  const apiBaseUrl = getApiBaseUrl();
  const cookie = request.headers.get("cookie");
  const origin = request.nextUrl.origin;
  const headers = new Headers({ Accept: "application/json", Origin: origin });
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (cookie) headers.set("Cookie", cookie);
  if (forwardedFor) headers.set("X-Forwarded-For", forwardedFor);

  try {
    const response = await fetch(`${apiBaseUrl}/auth/me`, {
      headers,
      cache: "no-store",
    });

    if (response.status === 401) {
      const refresh = await fetch(`${apiBaseUrl}/auth/refresh`, {
        method: "POST",
        headers,
        cache: "no-store",
      });

      if (refresh.ok) {
        const result = (await refresh.json()) as { user: AuthenticatedUser };
        return {
          kind: "authenticated",
          user: result.user,
          setCookies: refresh.headers.getSetCookie(),
        };
      }

      if (refresh.status >= 500) {
        return { kind: "unavailable" };
      }

      return {
        kind: "anonymous",
        setCookies: refresh.headers.getSetCookie(),
      };
    }

    if (!response.ok) {
      return { kind: "unavailable" };
    }

    const user = (await response.json()) as AuthenticatedUser;
    return { kind: "authenticated", user, setCookies: [] };
  } catch (error) {
    if (error instanceof TypeError) {
      return { kind: "unavailable" };
    }
    throw error;
  }
}

function nextResponse(
  request: NextRequest,
  setCookies: string[],
): NextResponse {
  const headers = new Headers(request.headers);
  const cookieValues = new Map<string, string>();
  for (const pair of (headers.get("cookie") ?? "").split(";")) {
    const separator = pair.indexOf("=");
    if (separator > 0) {
      cookieValues.set(pair.slice(0, separator).trim(), pair.slice(separator + 1));
    }
  }

  for (const cookie of setCookies) {
    const pair = cookie.split(";", 1)[0];
    const separator = pair.indexOf("=");
    if (separator > 0) {
      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1);
      if (!value || /(?:^|;)\s*Max-Age=0(?:;|$)/i.test(cookie)) {
        cookieValues.delete(name);
      } else {
        cookieValues.set(name, value);
      }
    }
  }

  if (cookieValues.size > 0) {
    headers.set(
      "cookie",
      Array.from(cookieValues, ([name, value]) => `${name}=${value}`).join("; "),
    );
  } else {
    headers.delete("cookie");
  }

  const response = NextResponse.next({ request: { headers } });
  for (const cookie of setCookies) {
    response.headers.append("Set-Cookie", cookie);
  }
  return response;
}

function redirectResponse(url: URL, setCookies: string[]): NextResponse {
  const response = NextResponse.redirect(url);
  for (const cookie of setCookies) {
    response.headers.append("Set-Cookie", cookie);
  }
  return response;
}

function serviceUnavailableResponse(): NextResponse {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>RiverPen Tutorials — temporarily unavailable</title>
<style>
  body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    background: #fcfaf8; color: #292722; }
  .card { max-width: 26rem; margin: 1.5rem; padding: 2.5rem 2rem; text-align: center;
    background: #fffefd; border: 1px solid #e7e2d8; border-radius: 1.25rem; }
  .badge { width: 3.5rem; height: 3.5rem; margin: 0 auto 1.25rem; border-radius: 1rem;
    display: flex; align-items: center; justify-content: center;
    background: rgba(43,127,255,.1); color: #2b7fff; font-size: 1.5rem; font-weight: 700; }
  h1 { margin: 0; font-size: 1.4rem; font-weight: 700; }
  p { margin: .75rem 0 0; font-size: .9rem; line-height: 1.6; color: #6d685f; }
  a { display: inline-block; margin-top: 1.5rem; padding: .7rem 1.4rem; border-radius: .6rem;
    background: #2b7fff; color: #fff; font-weight: 600; font-size: .9rem; text-decoration: none; }
  .meta { margin-top: 1.25rem; font-family: ui-monospace, monospace; font-size: .7rem; color: #a8a396; }
</style>
</head>
<body>
  <div class="card">
    <div class="badge" aria-hidden="true">!</div>
    <h1>RiverPen is temporarily unavailable</h1>
    <p>The learning service did not respond. This is usually brief — please try again in a moment.
       Your courses, progress and payments are safe.</p>
    <a href="javascript:location.reload()">Try again</a>
    <p class="meta">Authentication service unavailable · 503</p>
  </div>
</body>
</html>`;
  return new NextResponse(html, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "30" },
  });
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const protectedPath = isProtectedPath(pathname);
  const guestOnlyPath = isGuestOnlyPath(pathname);

  if (!protectedPath && !guestOnlyPath) {
    return NextResponse.next();
  }

  const auth = await lookupUser(request);
  if (auth.kind === "unavailable") {
    if (protectedPath) {
      return serviceUnavailableResponse();
    }
    return NextResponse.next();
  }

  if (auth.kind === "anonymous") {
    if (guestOnlyPath) {
      if (pathname === "/login" || pathname === "/register") {
        const destination = pathname === "/login" ? "/signin" : "/signup";
        return redirectResponse(
          new URL(`${destination}${search}`, request.url),
          auth.setCookies,
        );
      }
      return nextResponse(request, auth.setCookies);
    }

    const signIn = new URL("/signin", request.url);
    signIn.searchParams.set("next", `${pathname}${search}`);
    return redirectResponse(signIn, auth.setCookies);
  }

  if (
    matchesRoot(pathname, "/admin") &&
    auth.user.role !== "ADMIN"
  ) {
    return redirectResponse(new URL("/dashboard", request.url), auth.setCookies);
  }

  if (
    matchesRoot(pathname, "/instructor") &&
    pathname !== "/instructor/apply" &&
    auth.user.role !== "INSTRUCTOR" &&
    auth.user.role !== "ADMIN"
  ) {
    return redirectResponse(new URL("/dashboard", request.url), auth.setCookies);
  }

  if (guestOnlyPath) {
    if (pathname === "/login" || pathname === "/register") {
      return redirectResponse(
        new URL(pathname === "/login" ? "/signin" : "/signup", request.url),
        auth.setCookies,
      );
    }
    return redirectResponse(new URL("/dashboard", request.url), auth.setCookies);
  }

  return nextResponse(request, auth.setCookies);
}

export const config = {
  matcher: [
    "/signin",
    "/signup",
    "/login",
    "/register",
    "/dashboard/:path*",
    "/my-courses/:path*",
    "/assessments/:path*",
    "/assignments/:path*",
    "/results/:path*",
    "/payments/:path*",
    "/notifications/:path*",
    "/profile/:path*",
    "/learn/:path*",
    "/instructor/:path*",
    "/admin/:path*",
    "/health/:path*",
  ],
};
