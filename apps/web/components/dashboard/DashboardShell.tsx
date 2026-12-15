"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import Sidebar, { SidebarFallback } from "@/components/dashboard/Sidebar";
import Topbar from "@/components/dashboard/Topbar";
import { signOut, type AuthenticatedUser } from "@/lib/auth-client";

export default function DashboardShell({
  children,
  user,
}: {
  children: React.ReactNode;
  user: AuthenticatedUser;
}) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    if (!sidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setSidebarOpen(false);
        document.getElementById("dashboard-menu-toggle")?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError(null);
    try {
      await signOut();
      router.replace("/signin");
      router.refresh();
    } catch {
      setSignOutError("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <Suspense
        fallback={
          <SidebarFallback
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            user={user}
          />
        }
      >
        <Sidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          user={user}
        />
      </Suspense>
      <div className="min-h-screen lg:pl-[248px]">
        <Topbar
          menuOpen={sidebarOpen}
          onMenu={() => setSidebarOpen((open) => !open)}
          onSignOut={handleSignOut}
          signingOut={signingOut}
          user={user}
        />
        {signOutError && (
          <p role="alert" className="px-6 pt-3 text-sm text-danger">
            {signOutError}
          </p>
        )}
        <main
          id="dashboard-main"
          className="bg-background mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
