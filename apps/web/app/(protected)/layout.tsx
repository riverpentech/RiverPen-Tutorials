import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/DashboardShell";
import { getCurrentUser } from "@/lib/server-auth";

export const instant = false;

async function ProtectedContent({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/signin");
  }

  return <DashboardShell user={user}>{children}</DashboardShell>;
}

export default function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <ProtectedContent>{children}</ProtectedContent>
    </Suspense>
  );
}
