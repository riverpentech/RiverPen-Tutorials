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

export type UploadContext = {
  purpose?: "material" | "submission";
  courseId?: string;
  lessonId?: string;
};

type CloudinarySignatureResponse = {
  cloudName: string;
  apiKey: string;
  signature: string;
  params: Record<string, string | number>;
  uploadUrl: string;
};

type CloudinaryUploadResult = {
  public_id?: string;
  secure_url?: string;
  error?: { message?: string };
};

type R2InitResponse = {
  fileId: string;
  mode: "single" | "multipart";
  uploadUrl?: string;
  uploadId?: string;
  partSizeBytes?: number;
  contentType: string;
};

function toBrowserUrl(url: string): string {
  return url.replace(/^\/api\/v1\//, "/api/backend/");
}

async function uploadToCloudinary(
  file: File,
): Promise<UploadedFileResponse> {
  const signature = await apiPost<CloudinarySignatureResponse>(
    "files/cloudinary/signature",
    { kind: "public", fileName: file.name },
  );

  const formData = new FormData();
  formData.append("file", file);
  for (const [key, value] of Object.entries(signature.params)) {
    formData.append(key, String(value));
  }
  formData.append("api_key", signature.apiKey);
  formData.append("signature", signature.signature);

  const uploadResponse = await fetch(signature.uploadUrl, {
    method: "POST",
    body: formData,
  });
  const result = (await uploadResponse
    .json()
    .catch(() => null)) as CloudinaryUploadResult | null;
  if (!uploadResponse.ok || !result?.public_id) {
    throw new ApiError(
      result?.error?.message ?? "The image could not be uploaded to storage.",
      uploadResponse.status,
    );
  }

  const confirmed = await apiPost<UploadedFileResponse>(
    "files/cloudinary/confirm",
    {
      kind: "public",
      publicId: result.public_id,
      fileName: file.name,
    },
  );
  return { ...confirmed, url: toBrowserUrl(confirmed.url) };
}

async function putToR2(
  url: string,
  body: Blob,
  contentType: string,
): Promise<Response> {
  const response = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body,
  });
  if (!response.ok) {
    throw new ApiError(
      `The storage upload failed (${response.status}).`,
      response.status,
    );
  }
  return response;
}

async function uploadToR2(
  file: File,
  context: UploadContext,
): Promise<UploadedFileResponse> {
  const init = await apiPost<R2InitResponse>("files/uploads/init", {
    fileName: file.name,
    contentType: file.type,
    sizeBytes: file.size,
    purpose: context.purpose ?? "submission",
    courseId: context.courseId,
    lessonId: context.lessonId,
  });

  try {
    if (init.mode === "single") {
      if (!init.uploadUrl) {
        throw new ApiError("The storage upload URL is missing.", 502);
      }
      await putToR2(init.uploadUrl, file, init.contentType);
      const completed = await apiPost<UploadedFileResponse>(
        "files/uploads/complete",
        { fileId: init.fileId },
      );
      return { ...completed, url: toBrowserUrl(completed.url) };
    }

    if (!init.uploadId || !init.partSizeBytes) {
      throw new ApiError("The multipart upload details are missing.", 502);
    }
    const partSize = init.partSizeBytes;
    const parts: { partNumber: number; etag: string }[] = [];

    for (
      let partNumber = 1, offset = 0;
      offset < file.size;
      partNumber += 1, offset += partSize
    ) {
      const end = Math.min(offset + partSize, file.size);
      const { url } = await apiPost<{ url: string }>(
        "files/uploads/multipart/part",
        { fileId: init.fileId, partNumber },
      );
      const response = await putToR2(
        url,
        file.slice(offset, end),
        init.contentType,
      );
      const etag = response.headers.get("ETag");
      if (!etag) {
        throw new ApiError("The storage upload did not return an ETag.", 502);
      }
      parts.push({ partNumber, etag: etag.replace(/^"|"$/g, "") });
    }

    const completed = await apiPost<UploadedFileResponse>(
      "files/uploads/multipart/complete",
      { fileId: init.fileId, uploadId: init.uploadId, parts },
    );
    return { ...completed, url: toBrowserUrl(completed.url) };
  } catch (error) {
    if (init.mode === "multipart" && init.uploadId) {
      await apiPost("files/uploads/multipart/abort", {
        fileId: init.fileId,
        uploadId: init.uploadId,
      }).catch(() => undefined);
    }
    throw error;
  }
}

export async function apiUpload(
  file: File,
  visibility: "public" | "private" = "public",
  context: UploadContext = {},
): Promise<UploadedFileResponse> {
  if (visibility === "private") {
    return uploadToR2(file, context);
  }
  return uploadToCloudinary(file);
}
