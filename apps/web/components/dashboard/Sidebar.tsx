"use client";

import {
  BarChart3,
  Bell,
  BookOpen,
  ClipboardList,
  CreditCard,
  FileText,
  Flag,
  FolderTree,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  Receipt,
  Settings,
  ShieldCheck,
  User,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { DashboardUser } from "@/components/dashboard/types";
import Image from "next/image";

type NavItem = {
  label: string;
  to: string;
  icon: LucideIcon;
};

type SidebarProps = {
  open: boolean;
  onClose: () => void;
  user?: DashboardUser | null;
};

export const learnerNav: NavItem[] = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "My courses", to: "/my-courses", icon: BookOpen },
  { label: "Assessments", to: "/assessments", icon: ListChecks },
  { label: "Assignments", to: "/assignments", icon: ClipboardList },
  { label: "Results", to: "/results", icon: FileText },
  { label: "Payments", to: "/payments", icon: CreditCard },
  { label: "Notifications", to: "/notifications", icon: Bell },
  { label: "Profile", to: "/profile", icon: User },
];

export const instructorNav: NavItem[] = [
  { label: "Dashboard", to: "/instructor", icon: LayoutDashboard },
  { label: "My courses", to: "/instructor/courses", icon: BookOpen },
  { label: "Grading", to: "/instructor/grading", icon: ClipboardList },
  { label: "Analytics", to: "/instructor/analytics", icon: BarChart3 },
  { label: "Teaching profile", to: "/instructor/profile", icon: GraduationCap },
];

export const adminNav: NavItem[] = [
  { label: "Overview", to: "/admin", icon: LayoutDashboard },
  { label: "Users", to: "/admin/users", icon: Users },
  { label: "Instructor verification", to: "/admin/instructors", icon: ShieldCheck },
  { label: "Courses", to: "/admin/courses", icon: BookOpen },
  { label: "Categories", to: "/admin/categories", icon: FolderTree },
  { label: "Enrolments", to: "/admin/enrolments", icon: GraduationCap },
  { label: "Payments", to: "/admin/payments", icon: Receipt },
  { label: "Moderation", to: "/admin/moderation", icon: Flag },
  { label: "Reports", to: "/admin/analytics", icon: BarChart3 },
  { label: "Audit log", to: "/admin/audit", icon: History },
  { label: "Settings", to: "/admin/settings", icon: Settings },
];

function NavSection({
  title,
  items,
  pathname,
  onNavigate,
}: {
  title: string;
  items: NavItem[];
  pathname: string;
  onNavigate: () => void;
}) {
  const activeItem = items
    .filter(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0];

  return (
    <div className="mb-6">
      <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        {title}
      </p>
      <nav aria-label={title} className="space-y-0.5">
        {items.map((item) => {
          const isActive = item.to === activeItem?.to;
          const Icon = item.icon;

          return (
            <Link
              key={`${title}-${item.to}`}
              href={item.to}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                isActive && "bg-primary/5 !text-primary font-semibold",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function SidebarView({
  open,
  onClose,
  user,
  pathname,
}: SidebarProps & { pathname: string }) {
  const isAdmin = user?.role === "ADMIN";
  const isInstructor = user?.role === "INSTRUCTOR" || isAdmin;

  function closeMenu() {
    onClose();
    document.getElementById("dashboard-menu-toggle")?.focus();
  }

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={closeMenu}
          className="fixed inset-x-0 bottom-0 top-14 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
        />
      )}
      <aside
        id="dashboard-sidebar"
        aria-label="Dashboard navigation"
        className={cn(
          "fixed bottom-0 left-0 top-14 z-50 w-[248px] overflow-y-auto border-r border-border bg-background px-4 py-5 transition-[transform,visibility] duration-200 lg:inset-y-0 lg:visible lg:translate-x-0",
          open ? "visible translate-x-0" : "invisible -translate-x-full",
        )}
      >
        <div className="flex items-center justify-between">
          <Image src="/rt-logo.png" alt="Riverpen" className="h-6 w-6" width={24} height={24} />
          <h2 className="text-lg font-bold ml-3 text-brand-blue">Riverpen <span className="text-brand-amber text-sm">Tutorials</span></h2>
          <button
            type="button"
            onClick={closeMenu}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-7">
          <NavSection
            title="Learning"
            items={learnerNav}
            pathname={pathname}
            onNavigate={onClose}
          />
          {isInstructor && (
            <NavSection
              title="Teaching"
              items={instructorNav}
              pathname={pathname}
              onNavigate={onClose}
            />
          )}
          {isAdmin && (
            <NavSection
              title="Administration"
              items={adminNav}
              pathname={pathname}
              onNavigate={onClose}
            />
          )}
        </div>

        <div className="mt-2 border-t border-border/70 pt-4">
          <Link
            href="/courses"
            onClick={onClose}
            className="px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Browse the catalogue
          </Link>
        </div>
      </aside>
    </>
  );
}

export function SidebarFallback(props: SidebarProps) {
  return <SidebarView {...props} pathname="" />;
}

export default function Sidebar(props: SidebarProps) {
  const pathname = usePathname() ?? "";

  return <SidebarView {...props} pathname={pathname} />;
}
