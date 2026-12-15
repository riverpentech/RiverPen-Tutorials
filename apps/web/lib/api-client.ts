import type { ApiRow } from "@/files/api-shapes";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ApiErrorBody = {
  code?: string;
  message?: string | string[];
};

type ApiRequestOptions = {
  signal?: AbortSignal;
};

async function parseResponse<T>(response: Response): Promise<T> {
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const err =
      typeof body === "object" && body !== null
        ? (body as ApiErrorBody)
        : undefined;
    const message = Array.isArray(err?.message)
      ? err.message.join(" ")
      : err?.message;

    throw new ApiError(
      message ?? `The request failed (${response.status}).`,
      response.status,
      err?.code,
    );
  }
  return body as T;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const clean = path.replace(/^\/+/, "");
  if (!query) return `/api/backend/${clean}`;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `/api/backend/${clean}?${qs}` : `/api/backend/${clean}`;
}

export async function apiGet<T = ApiRow>(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
  options: ApiRequestOptions = {},
): Promise<T> {
  const response = await fetch(buildUrl(path, query), {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    signal: options.signal,
    headers: { Accept: "application/json" },
  });
  return parseResponse<T>(response);
}

export async function apiPost<T = ApiRow>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(buildUrl(path), {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return parseResponse<T>(response);
}

export async function apiPatch<T = ApiRow>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(buildUrl(path), {
    method: "PATCH",
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return parseResponse<T>(response);
}

export async function apiDelete<T = ApiRow>(path: string): Promise<T> {
  const response = await fetch(buildUrl(path), {
    method: "DELETE",
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  return parseResponse<T>(response);
}

export type UploadedFileResponse = {
  id: string;
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  visibility: "PUBLIC" | "PRIVATE";
};

export async function apiUpload(
  file: File,
  visibility: "public" | "private" = "public",
): Promise<UploadedFileResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const endpoint =
    visibility === "private" ? "files/upload-private" : "files/upload";

  const response = await fetch(buildUrl(endpoint), {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    body: formData,
  });
  const uploaded = await parseResponse<UploadedFileResponse>(response);
  return {
    ...uploaded,
    url: uploaded.url.replace(/^\/api\/v1\//, "/api/backend/"),
  };
}
