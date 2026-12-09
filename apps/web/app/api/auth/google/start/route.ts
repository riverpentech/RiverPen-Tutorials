import { getApiBaseUrl } from "@/lib/api-url";

function flowCookie(flow: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `rp_google_flow=${flow}; Path=/api/auth/callback/google; Max-Age=600; HttpOnly; SameSite=Lax${secure}`;
}

export async function GET(request: Request): Promise<Response> {
  const requestUrl = new URL(request.url);
  const flow = requestUrl.searchParams.get("flow");
  const acceptedTerms = requestUrl.searchParams.get("acceptedTerms") === "true";
  if (flow !== "login" && flow !== "signup") {
    return Response.json({ message: "Invalid Google sign-in request." }, { status: 400 });
  }
  if (flow === "signup" && !acceptedTerms) {
    return Response.json(
      { message: "Accept the terms before creating an account." },
      { status: 400 },
    );
  }

  const upstreamUrl = new URL(`${getApiBaseUrl()}/auth/google`);
  upstreamUrl.searchParams.set("flow", flow);
  upstreamUrl.searchParams.set("acceptedTerms", String(acceptedTerms));
  const next = requestUrl.searchParams.get("next");
  if (next) upstreamUrl.searchParams.set("next", next);

  const headers = new Headers({
    Accept: "application/json",
    Origin: requestUrl.origin,
  });
  const cookie = request.headers.get("cookie");
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (cookie) headers.set("Cookie", cookie);
  if (forwardedFor) headers.set("X-Forwarded-For", forwardedFor);

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      headers,
      cache: "no-store",
      redirect: "manual",
    });
  } catch (error) {
    if (error instanceof TypeError) {
      return Response.json(
        { message: "Authentication service is unavailable." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    throw error;
  }

  const responseHeaders = new Headers({ "Cache-Control": "no-store" });
  for (const setCookie of upstream.headers.getSetCookie()) {
    responseHeaders.append("Set-Cookie", setCookie);
  }

  const location = upstream.headers.get("location");
  if (upstream.status >= 300 && upstream.status < 400 && location) {
    responseHeaders.append("Set-Cookie", flowCookie(flow));
    responseHeaders.set("Location", location);
    return new Response(null, { status: upstream.status, headers: responseHeaders });
  }

  const contentType = upstream.headers.get("content-type");
  if (contentType) responseHeaders.set("Content-Type", contentType);
  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}
