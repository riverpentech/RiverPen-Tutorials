"use client";

import { Bell, LogOut, Menu } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/ModeToggle";
import type { DashboardUser } from "@/components/dashboard/types";
import { listMyNotifications } from "@/files/engagement.functions";
import { useClientQuery } from "@/lib/client-data-hooks";

type TopbarProps = {
  menuOpen: boolean;
  onMenu: () => void;
  onSignOut: () => void;
  signingOut: boolean;
  user?: DashboardUser | null;
};

export default function Topbar({
  menuOpen,
  onMenu,
  onSignOut,
  signingOut,
  user,
}: TopbarProps) {
  const { data: notifications, error: notificationError } = useClientQuery(listMyNotifications, ["notification-indicator", user?.id], undefined, {
    enabled: Boolean(user?.id),
    refetchInterval: 30000,
  });
  const unread = notifications?.unread ?? 0;
  const isInstructor = user?.role === "INSTRUCTOR" || user?.role === "ADMIN";
  const displayName =
    user?.fullName.trim() || user?.email.trim() || "Learner";
  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "L";

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
        <button
          id="dashboard-menu-toggle"
          type="button"
          onClick={onMenu}
          className=" rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-controls="dashboard-sidebar"
          aria-expanded={menuOpen}
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="ml-auto flex items-center gap-2">
          {isInstructor && (
            <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
              <Link href="/instructor/courses">Manage courses</Link>
            </Button>
          )}

          <ModeToggle />
          <Link
            href="/notifications"
            aria-label={notificationError ? "Notifications, unread count may be out of date" : unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
            title={notificationError ? "Unread count may be out of date" : undefined}
            className="relative rounded-lg border border-border p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unread > 0 && (
              <span aria-hidden="true" className="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary" />
            )}
          </Link>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onSignOut}
            disabled={signingOut}
            aria-label="Sign out"
            className=""
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Sign out</span>
          </Button>

          <Link
            href="/profile"
            role="group"
            className="flex items-center gap-2 rounded-lg border border-border py-1 pl-1 pr-2 transition-colors hover:bg-muted"
            aria-label={`Signed in as ${displayName} — open profile`}
          >
            <span
              aria-hidden="true"
              className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-[10px] font-bold text-primary-foreground"
            >
              {initials}
            </span>
            <span className="hidden max-w-40 truncate text-sm font-medium sm:inline">
              {displayName}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
