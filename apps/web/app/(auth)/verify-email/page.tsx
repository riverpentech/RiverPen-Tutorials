import type { Metadata } from "next";
import { Suspense } from "react";

import { VerifyEmailForm } from "@/components/auth/VerifyEmailForm";

export const metadata: Metadata = { title: "Verify email | RiverPen Tutorials" };

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-36" />}>
      <VerifyEmailForm />
    </Suspense>
  );
}
