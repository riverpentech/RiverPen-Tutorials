import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUpForm } from "@/components/auth/SignUpForm";

export const metadata: Metadata = { title: "Create account | RiverPen Tutorials" };

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="min-h-36" />}>
      <SignUpForm />
    </Suspense>
  );
}