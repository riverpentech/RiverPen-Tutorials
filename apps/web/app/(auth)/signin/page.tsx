import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth/SignInForm";

export const metadata: Metadata = { title: "Sign in | RiverPen Tutorials" };

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="min-h-36" />}>
      <SignInForm />
    </Suspense>
  );
}