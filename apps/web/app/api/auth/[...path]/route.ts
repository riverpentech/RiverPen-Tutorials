import { getApiBaseUrl } from "@/lib/api-url";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

const allowedMethods: Record<string, string[]> = {
  "forgot-password": ["POST"],
  login: ["POST"],
  logout: ["POST"],
  me: ["GET"],
  refresh: ["POST"],
  "register": ["POST"],
  "resend-verification": ["POST"],
  "reset-password": ["POST"],
  "verify-email": ["POST"],
};
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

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

  if (path.length !== 1 || !allowedMethods[path[0]]?.includes(request.method)) {
    return Response.json(
      { message: "Not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: string | undefined;
  if (request.method !== "GET") {
    body = await request.text();
    if (body.length > 32_768) {
      return Response.json(
        { message: "Request body is too large." },
        { status: 413, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  const headers = new Headers({
    Accept: "application/json",
    Origin: incomingUrl.origin,
  });
  const cookie = request.headers.get("cookie");
  const contentType = request.headers.get("content-type");
  const forwardedFor = request.headers.get("x-forwarded-for");

  if (cookie) headers.set("Cookie", cookie);
  if (contentType && body !== undefined) headers.set("Content-Type", contentType);
  if (forwardedFor) headers.set("X-Forwarded-For", forwardedFor);

  let upstream: Response;
  try {
    upstream = await fetch(`${getApiBaseUrl()}/auth/${path[0]}`, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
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

  const responseHeaders = new Headers();
  responseHeaders.set("Cache-Control", "no-store");
  const responseType = upstream.headers.get("content-type");
  if (responseType) responseHeaders.set("Content-Type", responseType);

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
