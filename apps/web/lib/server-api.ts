import "server-only";

import { cookies, headers } from "next/headers";

import { getApiBaseUrl } from "./api-url";

function serializeCookies(values: Array<{ name: string; value: string }>): string {
  return values.map(({ name, value }) => `${name}=${value}`).join("; ");
}

function mergeSetCookies(
  current: string,
  setCookies: string[],
): string {
  const cookieValues = new Map<string, string>();

  for (const pair of current.split(";")) {
    const separator = pair.indexOf("=");
    if (separator > 0) {
      cookieValues.set(pair.slice(0, separator).trim(), pair.slice(separator + 1));
    }
  }

  for (const cookie of setCookies) {
    const pair = cookie.split(";", 1)[0];
    const separator = pair.indexOf("=");
    if (separator > 0) {
      cookieValues.set(pair.slice(0, separator).trim(), pair.slice(separator + 1));
    }
  }

  return Array.from(cookieValues, ([name, value]) => `${name}=${value}`).join("; ");
}

export async function serverApiRequest(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  let cookieHeader = serializeCookies(cookieStore.getAll());
  const forwardedFor = requestHeaders.get("x-forwarded-for");
  const forwardedHost = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const forwardedProto = requestHeaders.get("x-forwarded-proto") ?? "http";
  const requestOrigin = requestHeaders.get("origin") ??
    (forwardedHost ? `${forwardedProto.split(",")[0]}://${forwardedHost}` : undefined);
  const url = `${getApiBaseUrl()}/${path.replace(/^\/+/, "")}`;
  const makeRequest = (cookie: string) =>
    fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
        ...(forwardedFor ? { "X-Forwarded-For": forwardedFor } : {}),
        ...init.headers,
      },
      cache: "no-store",
    });

  const original = await makeRequest(cookieHeader);
  if (original.status !== 401 || path === "auth/refresh") {
    return original;
  }

  const refresh = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      ...(requestOrigin ? { Origin: requestOrigin } : {}),
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      ...(forwardedFor ? { "X-Forwarded-For": forwardedFor } : {}),
    },
    cache: "no-store",
  });

  if (!refresh.ok) {
    return refresh.status >= 500 ? refresh : original;
  }

  cookieHeader = mergeSetCookies(cookieHeader, refresh.headers.getSetCookie());
  return makeRequest(cookieHeader);
}

export async function serverApiJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T | null; status: number }> {
  const response = await serverApiRequest(path, init);
  if (!response.ok) {
    return { data: null, status: response.status };
  }
  return {
    data: (await response.json()) as T,
    status: response.status,
  };
}
