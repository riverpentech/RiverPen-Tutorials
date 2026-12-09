import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = { title: "Reset password | RiverPen Tutorials" };

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-36" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
