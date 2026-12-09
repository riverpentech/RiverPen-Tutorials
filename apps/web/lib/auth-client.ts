export type AuthRole = "STUDENT" | "INSTRUCTOR" | "ADMIN";

export type AuthenticatedUser = {
  id: string;
  email: string;
  fullName: string;
  role: AuthRole;
  emailVerified: boolean;
  headline?: string | null;
  bio?: string | null;
  phone?: string | null;
};

type ApiErrorBody = {
  code?: string;
  message?: string | string[];
};

export class AuthApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "AuthApiError";
  }
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  retryUnauthorized = true,
): Promise<T> {
  const request = () =>
    fetch(`/api/auth/${path}`, {
      ...init,
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });

  let response = await request();

  if (response.status === 401 && retryUnauthorized && path !== "refresh") {
    const refreshed = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });

    if (refreshed.ok) {
      response = await request();
    }
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const errorBody =
      typeof body === "object" && body !== null
        ? (body as ApiErrorBody)
        : undefined;
    const message = Array.isArray(errorBody?.message)
      ? errorBody.message.join(" ")
      : errorBody?.message;

    throw new AuthApiError(
      message ?? `The request failed (${response.status}).`,
      response.status,
      errorBody?.code,
    );
  }

  return body as T;
}

export function signInWithCredentials(input: {
  email: string;
  password: string;
}): Promise<{ user: AuthenticatedUser }> {
  return requestJson(
    "login",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    false,
  );
}

export function signUp(input: {
  fullName: string;
  email: string;
  password: string;
  acceptedTerms: boolean;
}): Promise<{ message: string }> {
  return requestJson(
    "register",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    false,
  );
}

export function verifyEmail(token: string): Promise<{ user: AuthenticatedUser }> {
  return requestJson(
    "verify-email",
    { method: "POST", body: JSON.stringify({ token }) },
    false,
  );
}

export function resendVerification(email: string): Promise<{ message: string }> {
  return requestJson(
    "resend-verification",
    { method: "POST", body: JSON.stringify({ email }) },
    false,
  );
}

export function requestPasswordReset(email: string): Promise<{ message: string }> {
  return requestJson(
    "forgot-password",
    { method: "POST", body: JSON.stringify({ email }) },
    false,
  );
}

export function resetPassword(input: {
  token: string;
  password: string;
}): Promise<{ message: string }> {
  return requestJson(
    "reset-password",
    { method: "POST", body: JSON.stringify(input) },
    false,
  );
}

export function signOut(): Promise<{ message: string }> {
  return requestJson("logout", { method: "POST" }, false);
}

export function getAuthenticatedUser(): Promise<AuthenticatedUser> {
  return requestJson("me");
}
