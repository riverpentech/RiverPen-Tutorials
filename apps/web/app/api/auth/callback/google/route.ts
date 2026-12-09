import { getApiBaseUrl } from "@/lib/api-url";

function clearFlowCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `rp_google_flow=; Path=/api/auth/callback/google; Max-Age=0; HttpOnly; SameSite=Lax${secure}`;
}

function clearOAuthStateCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `rp_google_oauth=; Path=/api/auth/callback/google; Max-Age=0; HttpOnly; SameSite=Lax${secure}`;
}

function getFlow(request: Request): "login" | "signup" {
  const flowCookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith("rp_google_flow="));
  return flowCookie === "rp_google_flow=signup" ? "signup" : "login";
}

function redirect(
  request: Request,
  path: string,
  cookies: string[] = [],
): Response {
  const headers = new Headers({
    "Cache-Control": "no-store",
    Location: new URL(path, request.url).toString(),
  });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}

function safeNextPath(path: unknown, baseUrl: string): string {
  if (typeof path !== "string" || !path.startsWith("/")) return "/dashboard";

  try {
    const target = new URL(path, baseUrl);
    if (
      target.origin === new URL(baseUrl).origin &&
      !target.pathname.startsWith("/signin") &&
      !target.pathname.startsWith("/signup")
    ) {
      return `${target.pathname}${target.search}${target.hash}`;
    }
  } catch {
    return "/dashboard";
  }

  return "/dashboard";
}

export async function GET(request: Request): Promise<Response> {
  const requestUrl = new URL(request.url);
  const flow = getFlow(request);
  const callbackError = requestUrl.searchParams.get("error");
  const code = requestUrl.searchParams.get("code");
  const state = requestUrl.searchParams.get("state");

  if (callbackError || !code || !state) {
    const destination = flow === "signup" ? "/signup" : "/signin";
    return redirect(request, `${destination}?oauthError=google`, [
      clearOAuthStateCookie(),
      clearFlowCookie(),
    ]);
  }

  const headers = new Headers({
    Accept: "application/json",
    "Content-Type": "application/json",
    Origin: requestUrl.origin,
  });
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("Cookie", cookie);

  let upstream: Response;
  try {
    upstream = await fetch(`${getApiBaseUrl()}/auth/google/callback`, {
      method: "POST",
      headers,
      body: JSON.stringify({ code, state }),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof TypeError) {
      return redirect(
        request,
        `/signin?oauthError=google`,
        [clearOAuthStateCookie(), clearFlowCookie()],
      );
    }
    throw error;
  }

  const responseCookies = upstream.headers.getSetCookie();
  responseCookies.push(clearFlowCookie());
  if (!upstream.ok) {
    const destination = flow === "signup" ? "/signup" : "/signin";
    return redirect(
      request,
      `${destination}?oauthError=google`,
      responseCookies,
    );
  }

  let result: { redirectTo?: unknown };
  try {
    result = (await upstream.json()) as { redirectTo?: unknown };
  } catch {
    return redirect(request, "/signin?oauthError=google", responseCookies);
  }

  return redirect(
    request,
    safeNextPath(result.redirectTo, request.url),
    responseCookies,
  );
}
