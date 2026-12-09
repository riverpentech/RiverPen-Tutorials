"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

import {
  AuthApiError,
  getAuthenticatedUser,
  signOut,
  type AuthenticatedUser,
} from "@/lib/auth-client";

type AuthContextValue = {
  user: (AuthenticatedUser & {
    full_name: string;
    account_status: string;
    is_instructor: boolean;
  }) | null;
  isAuthenticated: boolean;
  isLoadingAuth: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  navigateToLogin: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthContextValue["user"]>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const authenticated = await getAuthenticatedUser();
      setUser({
        ...authenticated,
        full_name: authenticated.fullName,
        account_status: "active",
        is_instructor: authenticated.role === "INSTRUCTOR",
      });
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) {
        setUser(null);
      } else {
        throw error;
      }
    } finally {
      setIsLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAuthenticatedUser()
      .then((authenticated) => {
        if (active) {
          setUser({
            ...authenticated,
            full_name: authenticated.fullName,
            account_status: "active",
            is_instructor: authenticated.role === "INSTRUCTOR",
          });
        }
      })
      .catch((error: unknown) => {
        if (error instanceof AuthApiError && error.status === 401 && active) {
          setUser(null);
        } else if (!(error instanceof AuthApiError) && active) {
          console.error("Could not load the current user.", error);
        }
      })
      .finally(() => {
        if (active) setIsLoadingAuth(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    setUser(null);
    router.replace("/signin");
    router.refresh();
  }, [router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoadingAuth,
      refresh,
      logout,
      navigateToLogin: () => router.push("/signin"),
    }),
    [isLoadingAuth, logout, refresh, router, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
