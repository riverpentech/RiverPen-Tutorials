import "server-only";

import { cache } from "react";

import { serverApiRequest } from "./server-api";
import type { AuthenticatedUser } from "./auth-client";

export const getCurrentUser = cache(
  async (): Promise<AuthenticatedUser | null> => {
    const response = await serverApiRequest("auth/me");

    if (response.status === 401) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`Could not load the current user (${response.status}).`);
    }

    return (await response.json()) as AuthenticatedUser;
  },
);
