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
  "/courses",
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
      return new NextResponse("Authentication service is unavailable.", {
        status: 503,
      });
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
    "/courses/:path*",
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
