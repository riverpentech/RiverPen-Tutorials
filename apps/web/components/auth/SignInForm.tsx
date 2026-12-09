"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthApiError, signInWithCredentials } from "@/lib/auth-client";
import {
  AuthDivider,
  AuthHeading,
  Field,
  FormError,
  primaryButtonClass,
} from "@/lib/authparts";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { PasswordInput } from "./PasswordInput";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errors = { email?: string; password?: string };

function getSafeNextPath(next: string | null): string {
  if (
    next?.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/signin") &&
    !next.startsWith("/signup")
  ) {
    return next;
  }

  return "/dashboard";
}

export function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resetComplete = searchParams.get("reset") === "success";
  const googleError = searchParams.get("oauthError") === "google";
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errors, setErrors] = React.useState<Errors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [emailUnverified, setEmailUnverified] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setEmailUnverified(false);

    const nextErrors: Errors = {};
    if (!EMAIL_RE.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!password) {
      nextErrors.password = "Enter your password.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      await signInWithCredentials({ email: email.trim(), password });
      router.replace(getSafeNextPath(searchParams.get("next")));
      router.refresh();
    } catch (error) {
      if (error instanceof AuthApiError) {
        setFormError(error.message);
        setEmailUnverified(error.code === "EMAIL_NOT_VERIFIED");
      } else {
        setFormError("Unable to sign in right now. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <AuthHeading title="Sign in" description="Welcome back to RiverPen Tutorials." />
      {resetComplete && (
        <p role="status" className="mb-4 text-sm text-foreground-muted">
          Your password has been reset. Sign in with your new password.
        </p>
      )}
      <FormError
        message={
          formError ??
          (googleError
            ? "Google sign-in could not be completed. If you are new to RiverPen, create an account first."
            : null)
        }
      />
      {emailUnverified && (
        <p className="mb-4 text-sm">
          <Link
            href={`/verify-email?email=${encodeURIComponent(email.trim())}`}
            className="text-brand-blue-soft hover:underline"
          >
            Resend your verification link
          </Link>
        </p>
      )}

      <GoogleSignInButton
        flow="login"
        next={searchParams.get("next")}
      />
      <AuthDivider />

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field id="email" label="Email" error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            maxLength={320}
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            className="h-11"
          />
        </Field>

        <Field
          id="password"
          label="Password"
          error={errors.password}
          action={
            <Link
              href="/forgot-password"
              className="text-xs text-foreground-muted hover:text-foreground"
            >
              Forgot password?
            </Link>
          }
        >
          <PasswordInput
            id="password"
            autoComplete="current-password"
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "password-error" : undefined}
          />
        </Field>

        <Button
          type="submit"
          disabled={loading}
          className={`mt-2 ${primaryButtonClass}`}
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : null}
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-foreground-muted">
        New to RiverPen?{" "}
        <Link href="/signup" className="text-brand-blue-soft hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
