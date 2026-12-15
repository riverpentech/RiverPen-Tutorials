import { getApiBaseUrl } from "@/lib/api-url";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

const BLOCKED_PREFIXES = new Set(["auth"]);
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function mergeSetCookies(current: string, setCookies: string[]): string {
  const cookieValues = new Map<string, string>();
  for (const pair of current.split(";")) {
    const separator = pair.indexOf("=");
    if (separator > 0) {
      cookieValues.set(
        pair.slice(0, separator).trim(),
        pair.slice(separator + 1),
      );
    }
  }
  for (const cookie of setCookies) {
    const pair = cookie.split(";", 1)[0];
    const separator = pair.indexOf("=");
    if (separator > 0) {
      cookieValues.set(
        pair.slice(0, separator).trim(),
        pair.slice(separator + 1),
      );
    }
  }
  return Array.from(cookieValues, ([k, v]) => `${k}=${v}`).join("; ");
}

async function forward(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const { path } = await context.params;
  const incomingUrl = new URL(request.url);
  if (
    MUTATING_METHODS.has(request.method) &&
    request.headers.get("origin") !== incomingUrl.origin
  ) {
    return Response.json(
      { message: "This request origin is not allowed." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!path.length || BLOCKED_PREFIXES.has(path[0] ?? "")) {
    return Response.json(
      { message: "Not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const targetPath = path.map((segment) => encodeURIComponent(segment)).join("/");
  const targetUrl = `${getApiBaseUrl()}/${targetPath}${incomingUrl.search}`;

  const body =
    request.method === "GET" || request.method === "HEAD"
      ? undefined
      : await request.arrayBuffer();

  const contentType = request.headers.get("content-type");
  const forwardedFor = request.headers.get("x-forwarded-for");
  let cookieHeader = request.headers.get("cookie") ?? "";

  const makeRequest = (cookie: string) => {
    const headers = new Headers({
      Accept: "application/json",
      Origin: incomingUrl.origin,
    });
    if (cookie) headers.set("Cookie", cookie);
    if (contentType && body !== undefined) {
      headers.set("Content-Type", contentType);
    }
    if (forwardedFor) headers.set("X-Forwarded-For", forwardedFor);

    return fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: request.signal,
    });
  };

  let upstream: Response;
  let refreshCookies: string[] = [];

  try {
    upstream = await makeRequest(cookieHeader);

    if (upstream.status === 401) {
      const refresh = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          Origin: incomingUrl.origin,
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
          ...(forwardedFor ? { "X-Forwarded-For": forwardedFor } : {}),
        },
        cache: "no-store",
        signal: request.signal,
      });

      if (refresh.ok) {
        refreshCookies = refresh.headers.getSetCookie();
        cookieHeader = mergeSetCookies(cookieHeader, refreshCookies);
        upstream = await makeRequest(cookieHeader);
      }
    }
  } catch (error) {
    if (request.signal.aborted) {
      throw error;
    }
    if (error instanceof TypeError) {
      return Response.json(
        { message: "Backend service is unavailable." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    throw error;
  }

  const responseHeaders = new Headers();
  responseHeaders.set("Cache-Control", "no-store");
  const responseType = upstream.headers.get("content-type");
  if (responseType) responseHeaders.set("Content-Type", responseType);
  const contentDisposition = upstream.headers.get("content-disposition");
  if (contentDisposition) {
    responseHeaders.set("Content-Disposition", contentDisposition);
  }

  for (const setCookie of refreshCookies) {
    responseHeaders.append("Set-Cookie", setCookie);
  }
  for (const setCookie of upstream.headers.getSetCookie()) {
    responseHeaders.append("Set-Cookie", setCookie);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = forward;
export const POST = forward;
export const PATCH = forward;
export const DELETE = forward;
